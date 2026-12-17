"""Bake the baseline neighbourhood assets. Input layout and image bounds are listed in README.md."""

from walk_surfaces import bake_walk_surfaces

import argparse
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.merge import merge
from scipy import ndimage
from shapely import contains_xy, make_valid
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "input", type=Path, help="Directory holding OSM XML, survey sheets and aerial JPEGs"
)
parser.add_argument("output", type=Path, help="Static map asset directory")
args = parser.parse_args()
OUT = args.output
OUT.mkdir(exist_ok=True, parents=True)
W, S, E, N = 20.9505, 52.2695, 20.979, 52.2835
LON, LAT = 20.964, 52.277
MX, MZ = 68260, 111270


def local(lon, lat):
    return (round((lon - LON) * MX, 2), round((LAT - lat) * MZ, 2))


def geo(x, z):
    return (x / MX + LON, LAT - z / MZ)


def tags(e):
    return {v.get("k"): v.get("v") for v in e.findall("tag")}


nodes = {}
ways = {}
rels = {}
for f in sorted((args.input / "osm").glob("*.osm")):
    for e in ET.parse(f).getroot():
        if e.tag == "node":
            nodes[e.get("id")] = local(float(e.get("lon")), float(e.get("lat")))
        elif e.tag == "way":
            ways[e.get("id")] = e
        elif e.tag == "relation":
            rels[e.get("id")] = e


def line(e):
    return [nodes[n.get("ref")] for n in e.findall("nd") if n.get("ref") in nodes]


def parts(shape):
    if shape.geom_type == "Polygon":
        return [shape]
    return [p for p in getattr(shape, "geoms", []) if p.geom_type == "Polygon"]


def relation_poly(e):
    polys = {}
    for role in ["outer", "inner"]:
        ls = [
            LineString(line(ways[m.get("ref")]))
            for m in e.findall("member")
            if m.get("role") == role
            and m.get("ref") in ways
            and len(line(ways[m.get("ref")])) >= 2
        ]
        polys[role] = unary_union(list(polygonize(ls)))
    return polys["outer"].difference(polys["inner"])


NX, NZ = 821, 661
x0, z0 = local(W, N)
x1, z1 = local(E, S)
x, z = np.meshgrid(np.linspace(x0, x1, NX), np.linspace(z0, z1, NZ))
lon, lat = geo(x, z)
east, north = Transformer.from_crs(4326, 2180, always_xy=True).transform(lon, lat)


def sample_grid(pattern):
    fs = [rasterio.open(f) for f in args.input.glob(pattern)]
    arr, tr = merge(fs)
    arr = arr[0]
    col = (east - tr.c) / tr.a - 0.5
    row = (north - tr.f) / tr.e - 0.5
    out = ndimage.map_coordinates(
        arr.astype(np.float32), [row, col], order=1, mode="nearest"
    )
    return out


dtm = sample_grid("dtm/*.asc")
dsm = sample_grid("dsm/*.asc")
print(
    "ground and canopy",
    np.percentile(dtm, [0, 50, 100]),
    np.percentile(dsm, [0, 50, 100]),
)
if dtm.min() < 0:
    raise ValueError("incomplete terrain")


def uv(p):
    return ((p[0] - x0) / (x1 - x0) * (NX - 1), (p[1] - z0) / (z1 - z0) * (NZ - 1))


def locheight(grid, p):
    u, v = uv(p)
    return float(grid[np.clip(round(v), 0, NZ - 1), np.clip(round(u), 0, NX - 1)])


def out_ring(ring):
    return [[round(a, 1), round(b, 1)] for a, b in list(ring.coords)[:-1]]


def polydata(p):
    return [out_ring(p.exterior)] + [out_ring(h) for h in p.interiors]


def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False))


bounds = box(x0, z0, x1, z1)
records = []
ignored = set()
for id, e in rels.items():
    t = tags(e)
    if t.get("type") == "multipolygon" and ("building" in t or "building:part" in t):
        shape = relation_poly(e)
        if not shape.is_empty:
            records.extend((id, p, t) for p in parts(shape))
            ignored.update(
                m.get("ref") for m in e.findall("member") if m.get("role") == "outer"
            )
for id, e in ways.items():
    t = tags(e)
    l = line(e)
    if (
        ("building" in t or "building:part" in t)
        and id not in ignored
        and len(l) >= 4
        and l[0] == l[-1]
    ):
        records.extend((id, p, t) for p in parts(make_valid(Polygon(l))))

pieces = [p for _, p, t in records if "building:part" in t]
tree = STRtree(pieces)
buildings = []
mask = Image.new("L", (NX, NZ))
draw = ImageDraw.Draw(mask)


def number(v, default):
    try:
        return float(re.match(r"[0-9.]+", str(v))[0])
    except:
        return default


for id, p, t in records:
    if not p.intersects(bounds) or p.area < 5:
        continue
    if (
        t.get("building") in ["no", "construction"]
        or t.get("location") == "underground"
    ):
        continue
    if "building:part" not in t and pieces:
        hits = [
            pieces[i]
            for i in tree.query(p)
            if p.buffer(1).contains(pieces[i].representative_point())
        ]
        if hits:
            p = p.difference(unary_union(hits))
    for p in parts(p.intersection(bounds)):
        if p.area < 5:
            continue
        pt = p.representative_point().coords[0]
        base = locheight(dtm, pt)
        minheight = number(
            t.get("min_height"), number(t.get("building:min_level"), 0) * 3
        )
        # Sample across each footprint for a stable roof height even under a nearby tree.
        xmin, ymin, xmax, ymax = p.bounds

        u0, v0 = uv((xmin, ymin))
        u1, v1 = uv((xmax, ymax))
        ys = slice(max(0, int(v0)), min(NZ, int(v1) + 2))
        xs = slice(max(0, int(u0)), min(NX, int(u1) + 2))
        inside = contains_xy(p, x[ys, xs], z[ys, xs])
        samples = dsm[ys, xs][inside]
        h = float(np.median(samples)) - base if len(samples) else 0
        levels = number(t.get("building:levels"), 0)
        if levels and (h < levels * 2.35 or h > levels * 4.8):
            h = levels * 3.1
        if h < 2.1:
            h = (levels or (1 if p.area < 160 else 3)) * 3
        h = max(minheight + 1.3, number(t.get("height"), h))
        levels = round(levels or max(1, h / 3.1))
        city = id in ["314268607", "1254562322"]
        kind = (
            3
            if city
            else 2
            if t.get("building")
            in [
                "industrial",
                "retail",
                "commercial",
                "garage",
                "garages",
                "warehouse",
                "roof",
                "service",
            ]
            else 1
            if levels > 3
            else 0
        )
        buildings.append(
            dict(
                r=polydata(p.simplify(0.14, preserve_topology=True)),
                y=round(base - 90, 1),
                h=round(h, 1),
                m=minheight,
                f=levels,
                k=kind,
            )
        )
        draw.polygon([uv(pt) for pt in p.exterior.coords], fill=255)
        for hole in p.interiors:
            draw.polygon([uv(pt) for pt in hole.coords], fill=0)
print("building volumes", len(buildings))
save("buildings.json", buildings)
# Sample matching photo colours and elevation for vegetation and elevated road decks.
photo = Image.open(args.input / "aerial.jpg")
rgb = np.array(photo.resize((NX, NZ), Image.Resampling.BOX)).astype(float)
r, g, b = rgb.transpose(2, 0, 1)
dh = np.clip(dsm - dtm, 0, 39)
green = (g > r * 0.96) & (g > b * 1.03)
plant = ndimage.gaussian_filter(green.astype(float), 1.2) > 0.41
canopy = (dh > 2.3) & plant
canopy = ndimage.binary_closing(canopy, iterations=1)
# Locate crowns from maxima of the surface-height raster inside aerial vegetation.
vegetation = canopy & (ndimage.maximum_filter(np.asarray(mask), size=3) == 0)
height_field = np.where(vegetation, dh, 0)
smooth = ndimage.gaussian_filter(height_field, 0.88)
maxima = (smooth >= ndimage.maximum_filter(smooth, 5)) & vegetation & (smooth > 3.1)
candidates = list(zip(*np.nonzero(maxima)))
candidates.sort(key=lambda pos: -smooth[pos])
used = np.zeros((NZ, NX), bool)
crowns = []
step = (x1 - x0) / (NX - 1)


def add_tree(iz, ix):
    h = float(
        np.clip(
            np.max(height_field[max(0, iz - 1) : iz + 2, max(0, ix - 1) : ix + 2]),
            3,
            35,
        )
    )
    radius = min(10, max(2.1, h * 0.31))
    rad = int(np.ceil(radius / step))
    za, zb = max(0, iz - rad), min(NZ, iz + rad + 1)
    xa, xb = max(0, ix - rad), min(NX, ix + rad + 1)
    zz, xx = np.ogrid[za:zb, xa:xb]
    used[za:zb, xa:xb] |= (iz - zz) ** 2 + (ix - xx) ** 2 <= (radius / step) ** 2
    light = int(np.clip(np.mean(rgb[iz, ix]) * 0.8 + 62, 95, 195))
    crowns.append(
        [
            round(x[iz, ix], 1),
            round(z[iz, ix], 1),
            round(float(dtm[iz, ix]) - 90, 1),
            round(h, 1),
            round(radius * 2, 1),
            light,
        ]
    )


for iz, ix in candidates:
    if not used[iz, ix]:
        add_tree(iz, ix)
# Fill long continuous crowns between peaks, while keeping stems off open paths and roofs.
for iz in range(2, NZ - 2, 3):
    for ix in range(2, NX - 2, 3):
        if (
            not used[iz, ix]
            and vegetation[iz, ix]
            and smooth[iz, ix] > 5
            and height_field[iz, ix] > 6
        ):
            add_tree(iz, ix)
save("trees.json", crowns)
print("crown samples", len(crowns))
surface = dtm.copy()

streets = []
water = []
for id, e in ways.items():
    t = tags(e)
    l = line(e)
    if len(l) < 2:
        continue
    if t.get("highway") in [
        "motorway",
        "primary",
        "secondary",
        "tertiary",
        "residential",
        "service",
        "trunk",
        "trunk_link",
        "primary_link",
        "living_street",
        "unclassified",
    ]:
        ln = LineString(l).simplify(0.9)
        if ln.intersects(bounds):
            streets.append(
                [
                    2
                    if t["highway"]
                    in ["motorway", "trunk", "primary", "secondary", "tertiary"]
                    else 1,
                    [[round(a), round(b)] for a, b in ln.coords],
                ]
            )
        if "bridge" in t and t["bridge"] != "no":
            br = Image.new("L", (NX, NZ))
            ImageDraw.Draw(br).line([uv(pt) for pt in l], fill=255, width=6)
            surface = np.where(np.asarray(br) > 0, np.maximum(dtm, dsm), surface)
surface = np.where(ndimage.maximum_filter(np.asarray(mask), size=3) > 0, dtm, surface)
for pp in parts(relation_poly(rels["3981150"])):
    water.append(polydata(pp))
save(
    "map.json",
    dict(bounds=[x0, z0, x1, z1], size=[NX, NZ], streets=streets, water=water),
)
(OUT / "street").mkdir(exist_ok=True)
bake_walk_surfaces(ways, rels, tags, line, relation_poly, (x0, z0, x1, z1), OUT / "street" / "surfaces.png")
# Decimetres above 90 m in little-endian 16-bit integers. Keep terrain separate for picking and camera anchors.
np.rint((surface - 90) * 10).astype("<i2").tofile(OUT / "surface.bin")
np.rint((dtm[::5, ::5] - 90) * 10).astype("<i2").tofile(OUT / "ground.bin")
for name, quality in [("aerial", 89), ("core", 90), ("context", 77)]:
    im = Image.open(args.input / (name + ".jpg"))
    if name == "context":
        im.thumbnail((2048, 2048))
    im.save(OUT / (name + ".webp"), quality=quality, method=5)
