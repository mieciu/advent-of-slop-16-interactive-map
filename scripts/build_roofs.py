"""Bake survey roof triangles and eave edges into the compact browser payload.

Usage: python scripts/build_roofs.py DSM_DIRECTORY CITYGML_DIRECTORY
Requires numpy, scipy, shapely>=2.1, pyproj and rasterio.
The DSM directory contains the four 2025 GUGiK NMPT ASCII tiles. CityGML
expects the matching N-34-138-B-b-4 sheets from Warsaw's 2017 LoD2 archive.
"""

import json
import struct
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import rasterio
import shapely
from affine import Affine
from pyproj import Transformer
from rasterio.features import shapes
from rasterio.merge import merge
from scipy import ndimage
from scipy.signal import find_peaks
from shapely.geometry import Polygon, shape
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "map"
# Local scene coordinates use east for X and south for Z. Heights are metres
# above a 90 m offset in the EVRF2007 height system.
LON, LAT, MX, MZ, DATUM = 20.964, 52.277, 68260, 111270, 90
PROJECT = Transformer.from_crs(4326, 2180, always_xy=True)
UNPROJECT = Transformer.from_crs(2180, 4326, always_xy=True)


def polygons(value):
    if value.is_empty:
        return []
    if value.geom_type == "Polygon":
        return [value]
    return [p for p in getattr(value, "geoms", []) if p.geom_type == "Polygon"]


class Survey:
    def __init__(self, path):
        tiles = [rasterio.open(f) for f in sorted(path.glob("*.asc"))]
        pixels, self.transform = merge(tiles, bounds=(632995, 491050, 635010, 492690))
        self.raster = pixels[0].astype(np.float32)
        for tile in tiles:
            tile.close()

    def sample(self, x, z):
        x, z = np.asarray(x), np.asarray(z)
        east, north = PROJECT.transform(x / MX + LON, LAT - z / MZ)
        u = (east - self.transform.c) / self.transform.a - 0.5
        v = (north - self.transform.f) / self.transform.e - 0.5
        points = np.stack((v, u)).reshape(2, -1)
        return (
            ndimage.map_coordinates(
                self.raster, points, order=1, mode="nearest"
            ).reshape(x.shape)
            - DATUM
        )


class Roof:
    def __init__(self):
        self.vertices = []
        self.lookup = {}
        self.indices = []
        self.walls = []

    def facet(self, poly, height):
        for triangle in shapely.constrained_delaunay_triangles(poly).geoms:
            # Roof faces point up in a right-handed X/Y/Z scene.
            coords = list(orient(triangle, sign=-1).exterior.coords)[:3]
            face = []
            for x, z in coords:
                key = tuple(round(v * 10) for v in (x, height(x, z), z))
                if key not in self.lookup:
                    self.lookup[key] = len(self.vertices)
                    self.vertices.append(key)
                face.append(self.lookup[key])
            if len(set(face)) == 3:
                self.indices.extend(face)

    def edge(self, p, q, lo1, lo2, hi1, hi2, step):
        if max(hi1 - lo1, hi2 - lo2) < 0.25:
            return
        coords = [*p, *q, lo1, lo2, hi1, hi2]
        self.walls.append([*(round(v * 10) for v in coords), int(step)])

    def packed(self, index):
        header = struct.pack(
            "<HHIH", index, len(self.vertices), len(self.indices), len(self.walls)
        )
        return b"".join(
            [
                header,
                np.asarray(self.vertices, dtype="<i2").tobytes(),
                np.asarray(self.indices, dtype="<u2").tobytes(),
                np.asarray(self.walls, dtype="<i2").tobytes(),
            ]
        )


def mask_geometry(mask, transform, tolerance):
    pieces = []
    for mapping, _ in shapes(mask.astype("uint8"), mask=mask, transform=transform):
        poly = shape(mapping)
        if poly.area < 5:
            continue
        # The half-metre cells introduce a staircase along oblique walls.
        # A small symmetric opening plus simplification removes those cells.
        p = poly.buffer(-0.48).buffer(0.48).simplify(tolerance, preserve_topology=True)
        pieces.extend(part for part in polygons(p) if part.area >= 5)
    return unary_union(pieces)


def tiered_landmark(survey, footprint, base, levels, neighbours):
    """Trace each roof level and the vertical faces along real terrace breaks."""
    step = 0.35
    xmin, zmin, xmax, zmax = footprint.buffer(5).bounds
    xs = np.arange(xmin, xmax, step)
    zs = np.arange(zmin, zmax, step)
    x, z = np.meshgrid(xs, zs)
    y = ndimage.median_filter(survey.sample(x, z), size=3)
    distance = shapely.distance(footprint, shapely.points(x, z))
    near = distance < 4.5
    for other in neighbours:
        near &= distance <= shapely.distance(other, shapely.points(x, z))
    transform = Affine(step, 0, xmin - step / 2, 0, step, zmin - step / 2)
    shell = None
    layers = []
    previous = base
    for level in levels:
        threshold = (previous + level) * 0.5
        mask = near & (y >= threshold)
        shape_ = mask_geometry(
            ndimage.binary_closing(mask, iterations=1), transform, 0.56
        )
        if shell is not None:
            shape_ = shape_.intersection(shell)
        layers.append((level, shape_))
        shell = shape_
        previous = level

    roof = Roof()
    for i, (height, poly) in enumerate(layers):
        roof_area = poly.difference(layers[i + 1][1]) if i < len(layers) - 1 else poly
        for part in polygons(roof_area):
            roof.facet(part, lambda x, z: height)
        bottom = layers[i - 1][0] if i else base - 0.5
        for part in polygons(poly):
            oriented = orient(part, sign=1)
            for loop in [oriented.exterior, *oriented.interiors]:
                for a, b in zip(loop.coords, list(loop.coords)[1:]):
                    roof.edge(a, b, bottom, bottom, height, height, i > 0)
    return roof


def surface_rings(building, name):
    """Read CityGML polygons in the local scene's (east, up, south) coordinates."""
    for gm in building.findall(".//{*}" + name + "/.//{*}Polygon"):
        rings = []
        for ring in gm.findall(".//{*}LinearRing"):
            coords = np.array(
                [list(map(float, pos.text.split())) for pos in ring.findall("{*}pos")]
            )
            if len(coords) < 4:
                continue
            lon, lat = UNPROJECT.transform(coords[:, 0], coords[:, 1])
            rings.append(
                np.column_stack(
                    ((lon - LON) * MX, coords[:, 2] - DATUM, (LAT - lat) * MZ)
                )
            )
        if rings:
            yield rings


def plane_for(ring):
    a = np.column_stack((ring[:, 0], ring[:, 2], np.ones(len(ring))))
    return np.linalg.lstsq(a, ring[:, 1], rcond=None)[0]


def xy_polygon(rings):
    return Polygon(rings[0][:, [0, 2]], [r[:, [0, 2]] for r in rings[1:]]).buffer(0)


def gml_wall(roof, ring, shift, terrain):
    """Divide each vertical LoD2 face at its gable, eave and ledge vertices."""
    xz = ring[:, [0, 2]]
    a = xz[0]
    axis = xz[np.argmax(np.linalg.norm(xz - a, axis=1))] - a
    length = np.linalg.norm(axis)
    if length < 0.15:
        return
    axis /= length
    # Ensure the solid lies to the left when viewed in the X/Z plane.
    normal = np.cross(ring[:-1] - ring[0], ring[1:] - ring[0]).sum(axis=0)
    if normal[0] * axis[1] - normal[2] * axis[0] < 0:
        axis *= -1
    u = (xz - a) @ axis
    unique = np.unique(np.round(u, 3))
    y = ring[:, 1] + shift
    for start, stop in zip(unique, unique[1:]):
        if stop - start < 0.1:
            continue
        mid = (start + stop) / 2
        lines = []
        for i in range(len(ring) - 1):
            if min(u[i], u[i + 1]) < mid < max(u[i], u[i + 1]):
                slope = (y[i + 1] - y[i]) / (u[i + 1] - u[i])
                lines.append((y[i] + slope * (mid - u[i]), slope))
        if len(lines) < 2:
            continue
        low, high = min(lines), max(lines)
        lo1, lo2 = low[0] + low[1] * (start - mid), low[0] + low[1] * (stop - mid)
        hi1, hi2 = high[0] + high[1] * (start - mid), high[0] + high[1] * (stop - mid)
        step = min(lo1, lo2) > terrain + 2.5
        if not step:
            lo1, lo2 = min(lo1, terrain - 1.0), min(lo2, terrain - 1.0)
        roof.edge(a + start * axis, a + stop * axis, lo1, lo2, hi1, hi2, step)


def matched_gml(building, survey, base):
    facets = []
    observed, expected, weights = [], [], []
    for rings in surface_rings(building, "RoofSurface"):
        plane = plane_for(rings[0])
        for p in polygons(xy_polygon(rings)):
            if p.area < 0.1:
                continue
            facets.append((p, plane))
            # Compare the source geometry to modern survey observations. The
            # median difference also reconciles the KRON86 / EVRF2007 datums.
            minx, minz, maxx, maxz = p.bounds
            step = max(2.5, np.sqrt(p.area / 24))
            gx, gz = np.meshgrid(
                np.arange(minx + step / 2, maxx, step),
                np.arange(minz + step / 2, maxz, step),
            )
            mask = shapely.contains_xy(p.buffer(-0.55), gx, gz)
            x, z = gx[mask], gz[mask]
            if not len(x):
                x, z = map(np.array, zip(p.representative_point().coords[0]))
            obs = survey.sample(x, z)
            expected.extend(plane[0] * x + plane[1] * z + plane[2])
            observed.extend(obs)
            weights.extend([p.area / len(x)] * len(x))
    if not facets:
        return None
    diff = np.array(observed) - np.array(expected)
    weights = np.array(weights)
    order = np.argsort(diff)
    mid = np.searchsorted(np.cumsum(weights[order]), weights.sum() / 2)
    shift = diff[order[mid]]
    if abs(shift) > 2.8 or np.average(abs(diff - shift) < 2.2, weights=weights) < 0.66:
        return None
    roof = Roof()
    for poly, plane in facets:
        roof.facet(poly, lambda x, z: plane[0] * x + plane[1] * z + plane[2] + shift)
    for rings in surface_rings(building, "WallSurface"):
        gml_wall(roof, rings[0], shift, base)
    return roof if roof.indices and roof.walls else None


def measured_terraces(survey, footprint, base):
    """Recognise large level roof planes in recent, stepped apartment blocks."""
    xmin, zmin, xmax, zmax = footprint.bounds
    x, z = np.meshgrid(np.arange(xmin, xmax, 0.65), np.arange(zmin, zmax, 0.65))
    inside = shapely.contains_xy(footprint.buffer(-0.85), x, z)
    values = survey.sample(x[inside], z[inside]) - base
    values = values[(values > 2.4) & (values < 80)]
    if len(values) < 70:
        return None
    hist, edges = np.histogram(values, bins=np.arange(0, 81, 0.25))
    smooth = ndimage.gaussian_filter1d(hist.astype(float), 1.15)
    peaks, _ = find_peaks(smooth, distance=8, height=max(4, smooth.max() * 0.08))
    planes = []
    counted = np.zeros(len(values), dtype=bool)
    for peak in peaks:
        close = abs(values - (edges[peak] + 0.125)) < 0.68
        if close.sum() >= max(30, len(values) * 0.055):
            planes.append(base + float(np.median(values[close])))
            counted |= close
    if 2 <= len(planes) <= 5 and counted.mean() >= 0.65:
        return planes
    return None


def footprint_hash(buildings):
    """FNV-1a on quantised ordered footprint coordinates, mirrored in TS."""
    h = 2166136261
    for b in buildings:
        for ring in b["r"]:
            for val in [len(ring), *(round(v * 10) for point in ring for v in point)]:
                h = ((h ^ (val & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    return h


def main():
    survey = Survey(Path(sys.argv[1]))
    buildings = json.loads((OUTPUT / "buildings.json").read_text())
    footprints = [Polygon(b["r"][0], b["r"][1:]).buffer(0) for b in buildings]
    index = STRtree(footprints)
    result = {}
    for i, (b, p) in enumerate(zip(buildings, footprints)):
        # Roof levels are the modes of the 0.5 m 2025 height survey, relative
        # to local ground. A terrace is fitted independently on either wing.
        marymoncka = p.centroid.distance(shapely.Point(8, 49)) < 2 and b["f"] == 6
        if b["k"] != 3 and not marymoncka:
            continue
        levels = [13.05, 19.5, 21.95] if marymoncka else [29.55, 35.6, 37.65]
        neighbours = [footprints[j] for j in index.query(p.buffer(6)) if j != i]
        result[i] = tiered_landmark(
            survey, p, b["y"], [b["y"] + h for h in levels], neighbours
        )
        print(
            f"Landmark {i}: {len(result[i].indices) // 3} roof triangles, {len(result[i].walls)} wall strips"
        )
    print("Matching Warsaw LoD2 sheets to current footprints and DSM", flush=True)
    for path in sorted(Path(sys.argv[2]).glob("*.gml")):
        for _, building in ET.iterparse(path, events=("end",)):
            if not building.tag.endswith("}Building"):
                continue
            ground = unary_union(
                [xy_polygon(r) for r in surface_rings(building, "GroundSurface")]
            )
            scores = []
            for j in index.query(ground):
                if j in result or buildings[j]["m"] > 0:
                    continue
                area = ground.intersection(footprints[j]).area
                iou = area / (ground.area + footprints[j].area - area)
                if iou >= 0.72:
                    scores.append((iou, int(j)))
            if scores:
                _, j = max(scores)
                roof = matched_gml(building, survey, buildings[j]["y"])
                if roof:
                    result[j] = roof
            building.clear()
    for i, (b, p) in enumerate(zip(buildings, footprints)):
        if i in result or p.area < 160 or b["m"] > 0 or b["k"] == 2:
            continue
        levels = measured_terraces(survey, p, b["y"])
        if levels:
            neighbours = [footprints[j] for j in index.query(p.buffer(6)) if j != i]
            roof = tiered_landmark(survey, p, b["y"], levels, neighbours)
            if roof.indices and roof.walls:
                result[i] = roof
    payload = struct.pack(
        "<4sHHI", b"RFS1", len(buildings), len(result), footprint_hash(buildings)
    )
    payload += b"".join(roof.packed(index) for index, roof in sorted(result.items()))
    print("Surveyed buildings", len(result), "bytes", len(payload))
    (OUTPUT / "roofs.bin").write_bytes(payload)


if __name__ == "__main__":
    main()
