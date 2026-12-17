"""Rasterize street surface tags into the walk renderer's material weights."""

from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon

ASPHALT = (255, 0, 0)
PAVERS = (0, 255, 0)
SLABS = (0, 255, 255)
GRAVEL = (0, 0, 255)


def street_material(tags):
    highway = tags.get("area:highway") or tags.get("highway")
    if not highway or tags.get("indoor") == "yes" or tags.get("tunnel") in ("yes", "building_passage"):
        return None
    if tags.get("footway") == "crossing" or tags.get("cycleway") == "crossing":
        return None  # The carriageway's photograph carries the crossing markings.
    surface = tags.get("surface", "")
    if surface in ("ground", "dirt", "earth", "gravel", "fine_gravel", "compacted", "sand", "unpaved"):
        return GRAVEL
    if surface in ("paving_stones", "sett", "cobblestone", "unhewn_cobblestone"):
        return PAVERS
    if surface.startswith("concrete"):
        return SLABS
    if surface == "asphalt":
        return ASPHALT
    if surface not in ("paved", ""):
        return None
    if highway in ("footway", "pedestrian", "platform", "steps"):
        return SLABS
    if highway in ("path", "track", "bridleway"):
        return GRAVEL
    return ASPHALT if highway in ROAD_WIDTHS or highway.endswith("_link") else None


ROAD_WIDTHS = {"motorway": 8, "trunk": 8, "primary": 7, "secondary": 7, "tertiary": 6,
               "residential": 5.2, "unclassified": 5, "living_street": 4.5, "service": 3.3, "cycleway": 2.4}


def way_width(tags):
    highway = tags.get("highway", "")
    try:
        if "width" in tags:
            return min(25, max(0.5, float(tags["width"].removesuffix(" m"))))
        if "lanes" in tags:
            return min(25, max(2.6, float(tags["lanes"]) * 3.1))
    except ValueError:
        pass
    return ROAD_WIDTHS.get(highway, 4 if highway.endswith("_link") else 1.8)


def bake_walk_surfaces(ways, relations, tags_of, line_of, relation_polygon, bounds, output):
    left, top, right, bottom = bounds
    width = 3072
    scale = width / (right - left)
    height = round((bottom - top) * scale)
    image = Image.new("RGBA", (width, height), (0, 0, 0, 255))
    draw = ImageDraw.Draw(image)
    def points(coords):
        return [((x - left) * scale, (z - top) * height / (bottom - top)) for x, z in coords]

    areas, lines, lawns = [], [], []
    def is_lawn(t):
        return (t.get("landuse") in ("grass", "meadow", "forest") or t.get("natural") in ("grassland", "wood")
                or t.get("leisure") in ("park", "garden", "dog_park"))
    for relation in relations.values():
        tags = tags_of(relation)
        color = street_material(tags)
        if is_lawn(tags) and tags.get("type") == "multipolygon":
            lawns.append((relation_polygon(relation), (0, 0, 0, 0)))
        if color and tags.get("type") == "multipolygon":
            areas.append((relation_polygon(relation), color))
    for way in ways.values():
        tags = tags_of(way)
        color = street_material(tags)
        if is_lawn(tags):
            coords = line_of(way)
            if len(coords) > 3 and coords[0] == coords[-1]:
                lawns.append((Polygon(coords).buffer(0), (0, 0, 0, 0)))
        if not color:
            continue
        coords = line_of(way)
        if len(coords) < 2:
            continue
        if coords[0] == coords[-1] and len(coords) > 3 and ("area:highway" in tags or tags.get("area") == "yes"):
            areas.append((Polygon(coords).buffer(0), color))
        else:
            width_m = way_width(tags)
            lines.append((width_m, LineString(coords).buffer(width_m / 2, quad_segs=3), color))
    # Draw carriageways last so their surfaces continue across sidewalk centre lines.
    for shape, color in lawns + areas + [(p, c) for _, p, c in sorted(lines, key=lambda a: a[0])]:
        for poly in getattr(shape, "geoms", (shape,)):
            if poly.geom_type != "Polygon" or poly.is_empty:
                continue
            draw.polygon(points(poly.exterior.coords), fill=color)
            for hole in poly.interiors:
                draw.polygon(points(hole.coords), fill=(0, 0, 0))
    image.save(output, optimize=True)
