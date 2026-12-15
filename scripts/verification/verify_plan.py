"""P01 acceptance checks. No imports from the design model or drawing exporters."""

import argparse
import csv
import json
from dataclasses import dataclass, field
from itertools import combinations, pairwise
from math import dist, hypot, pi, radians, sqrt
from pathlib import Path

import ezdxf
import pdfplumber
import pypdfium2 as pdfium
from PIL import Image
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, unary_union

PAPER_TOL = 0.002  # mm. ReportLab writes a rounded points/mm transformation.
AREA_TOL = 0.20  # m². 96 segments per quadrant, compared with analytic allocations.
POINT_TOL = 0.00001  # m. Paving and path vertices are serialized to six decimals.
PT_PER_MM = 72 / 25.4


@dataclass
class Report:
    checks: list = field(default_factory=list)
    notes: list = field(default_factory=list)

    def check(self, condition, message):
        if not condition:
            raise ValueError(f"FAILED   {message}")
        self.checks.append("PASS   " + message)

    def __str__(self):
        return "\n".join(
            [
                "Eco Campus P01 / Correction 1 / Digital coordination checks",
                "Saved artifacts checked independently of the generator. No engineering or regulatory assessment.",
                "",
                *self.checks,
                "",
                f"{len(self.checks)} checks passed.",
                "",
                *self.notes,
                "",
            ]
        )


def read_text(path):
    b = path.read_bytes()
    if b.startswith(b"\xef\xbb\xbf") or b"\r" in b:
        raise ValueError(f"Expected UTF-8 without BOM and LF in {path.name}")
    return b.decode("utf-8")


def indexed(rows):
    out = {}
    for row in rows:
        if row["id"] in out:
            raise ValueError("Duplicate ID " + row["id"])
        out[row["id"]] = row
    return out


def numbers(row, fields):
    return [float(row[k]) for k in fields.split()]


def check_register(folder, data, report):
    def load(name):
        return indexed(csv.DictReader(read_text(folder / f"EC-P01-{name}.csv").splitlines()))

    controls = load("Control")
    pts = indexed(data["points"])
    d = data["dome"]
    f = data["frame"]
    check = report.check
    check(
        data["revision"] == "P01"
        and data["correction"] == 1
        and f["name"] == "EC-LOCAL"
        and f["unit"] == "m"
        and f["handedness"] == "right"
        and f["axes"] == ["+X project east", "+Y project north", "+Z up"]
        and f["transform_y_up"] == ["X", "Z", "-Y"]
        and f["cad_units_per_m"] == 1
        and f["geographic_crs"] is None,
        "P01 correction 1, right-handed EC-LOCAL metres with Z up and Y-up transform (X, Z, -Y)",
    )
    check(
        data["extent_xy"] == [-90, -90, 90, 70]
        and f["grid_x"] == {chr(65 + i): 10 * i - 90 for i in range(19)}
        and f["grid_y"] == {f"{i + 1:02}": 10 * i - 90 for i in range(17)},
        "180 × 160 m extent and full 10 m grid",
    )
    check(
        len(controls) == 37 and pts.keys() == controls.keys(),
        "37 unique control IDs in both JSON and CSV",
    )
    for k, p in pts.items():
        row = controls[k]
        x, y, z = p["xyz"]
        col = next((a for a, v in f["grid_x"].items() if v == x), "")
        num = next((a for a, v in f["grid_y"].items() if v == y), "")
        grid = col + num if col and num else ""
        if (
            p["xyz"] != numbers(row, "X_east_m Y_north_m Z_up_m")
            or p["name"] != row["name"]
            or p["role"] != row["role"]
            or not grid == p["grid"] == row["grid_if_exact"]
        ):
            raise ValueError(f"Control or grid mismatch for {k}")
    check(
        len({tuple(p["xyz"]) for p in pts.values()}) == 35
        and {k for k, p in pts.items() if p["xyz"] == [0, 0, 0]} == {"O", "B01", "B01-L00"},
        "All CSV coordinates, grids, names and roles agree with JSON. 35 locations with O, B01 and B01-L00 coincident",
    )
    check(
        [pts[k]["xyz"] for k in ["CP1", "CP2", "CP3"]] == [[-80, -80, 0], [80, -80, 0], [-80, 60, 0]]
        and pts["D01"]["grid"] == "J09"
        and pts["D01"]["xyz"] == d["center_xyz"] == [0, -10, 0]
        and pts["D01-A"]["xyz"] == [0, -10, d["height"]]
        and pts["T01-A"]["xyz"] == [0, 0, data["tree"]["top"]],
        "Registration baselines, tree top, D01 apex and J09 dome center 10 m south of O",
    )
    schedule = load("Schedule")
    items = data["allocations"]
    check(
        set(items) == {f"B{i:02}" for i in range(1, 8)} | {"W01", "W02"}
        and set(schedule) == set(items) | {"D01"},
        "Nine ground allocations and the D01 overlay in the schedule",
    )
    for key, row in schedule.items():
        if key == "D01":
            x, y, z = d["center_xyz"]
            r, t, opening = d["radius"], d["height"], 0
        else:
            it = items[key]
            x, y, z, r, t = [it[j] for j in ("x", "y", "base_z", "radius", "top_z")]
            opening = data["tree"]["open_radius"] if key == "B01" else 0
            if (
                pts[key]["xyz"] != [x, y, z]
                or row["name"] != it["name"]
                or row["basis"] != it["type"]
                or float(row["net_plan_m2"]) != it["plan_area_m2"]
            ):
                raise ValueError("Schedule mismatch " + key)
        values = [x, y, 2 * r, z, t, round(pi * (r * r - opening**2), 3)]
        if numbers(row, "center_X_m center_Y_m diameter_m base_Z_m top_Z_m net_plan_m2") != values:
            raise ValueError("Schedule dimensions " + key)
    check(
        schedule["D01"]["basis"] == "overlay only",
        "Schedule coordinates, diameters, levels and analytic net areas including the separate dome projection",
    )
    routes = load("Routes")
    check(
        set(routes) == set(data["paths"]) == {f"P{i:02}" for i in range(1, 14)},
        "All 13 path IDs in JSON and CSV",
    )
    for k, r in data["paths"].items():
        row = routes[k]
        ps = r["points"]
        length = LineString(ps).length
        if r["kind"] in ("circle", "arc"):
            s = r["parameters"]
            length = radians(s["end_deg"] - s["start_deg"]) * s["radius"]
            if any(abs(dist(q, s["center"]) - s["radius"]) > POINT_TOL for q in ps):
                raise ValueError("Arc samples " + k)
        elif r["kind"] == "line_then_cubic":
            ctrl = r["parameters"]["controls"]
            # Independent de Casteljau evaluation, including the leading straight.
            for i, p in enumerate(ps[1:]):
                t = i / (len(ps) - 2)
                q = ctrl
                while len(q) > 1:
                    q = [[(1 - t) * a + t * b for a, b in zip(u, v)] for u, v in pairwise(q)]
                if dist(q[0], p) > POINT_TOL:
                    raise ValueError("Cubic samples " + k)
        if (
            row["name"] != r["name"]
            or row["type"] != r["kind"]
            or round(length, 4) != r["length"]
            or r["z"] != 0
            or numbers(row, "width_m centerline_length_m start_X_m start_Y_m end_X_m end_Y_m Z_m")
            != [r["width"], r["length"], *ps[0], *ps[-1], r["z"]]
        ):
            raise ValueError("Path mismatch " + k)
    check(
        pts["G01"]["xyz"][:2] == data["paths"]["P01"]["points"][0]
        and pts["G04"]["xyz"][:2] == data["paths"]["P13"]["points"][0],
        "Path names, types, widths, lengths, endpoints, Z, samples and site gate connections",
    )
    return pts


def disk(center, radius):
    return Point(center).buffer(radius, quad_segs=96)


def check_ground(data, pts, report):
    check = report.check
    site = box(*data["extent_xy"])
    g = data["paving_xy_rings"]
    pave = Polygon(g[0], g[1:])
    check(
        pave.is_valid
        and site.covers(pave)
        and all(r[0] == r[-1] for r in g)
        and all(pave.covers(Point(pts[k]["xyz"][:2])) for k in ("G01", "G04")),
        "Valid connected paving polygon with closed rings and both gates",
    )
    items = data["allocations"]
    tree = data["tree"]
    hole = disk(tree["center"], tree["open_radius"])
    footprints = {k: disk((a["x"], a["y"]), a["radius"]) for k, a in items.items()}
    footprints["B01"] = footprints["B01"].difference(hole)
    check(
        all(site.contains(a) for a in footprints.values())
        and all(a.disjoint(b) for a, b in combinations(footprints.values(), 2)),
        "All ground allocations within the site and mutually separated",
    )
    check(
        sum(a.intersection(pave).area for a in footprints.values()) < 0.001
        and min(pave.distance(footprints[k]) for k in ("W01", "W02")) > 1,
        "Paving excludes allocations within 0.001 m² and stays over 1 m from each basin",
    )
    areas = data["areas_m2"]
    for prefix, key in [("B", "Program"), ("W", "Open water")]:
        exact = sum(
            pi * (a["radius"] ** 2 - (tree["open_radius"] ** 2 if k == "B01" else 0))
            for k, a in items.items()
            if k.startswith(prefix)
        )
        check(abs(areas[key] - exact) < 0.00051, f"{key} area from analytic radii within 0.00051 m²")
    check(
        abs(pave.area - areas["Paving"]) < 0.001,
        f"Serialized paving measures {pave.area:,.3f} m² within 0.001 m²",
    )
    grounds = site.difference(unary_union([*footprints.values(), pave]))
    delta = grounds.area - areas["Landscape reserve"]
    check(
        abs(delta) <= AREA_TOL,
        f"Polygonal landscape {grounds.area:,.4f} m² vs reported {areas['Landscape reserve']:,.3f} m². Difference {delta:+.4f} m² within {AREA_TOL:.2f} m²",
    )
    check(
        abs(sum(areas.values()) - site.area) < 0.002,
        "Rounded budget agrees with independently measured site area within 0.002 m²",
    )
    paths = data["paths"]
    axes = {k: LineString(r["points"]) for k, r in paths.items()}
    seen = set()
    todo = ["P01"]
    while todo:
        key = todo.pop()
        seen.add(key)
        todo.extend(k for k, a in axes.items() if k not in seen and a.distance(axes[key]) < POINT_TOL)
    check(
        seen == set(paths) and all(pave.buffer(POINT_TOL).covers(axis) for axis in axes.values()),
        "Every path connects to arrival and lies on the serialized paving",
    )
    entries = data["thresholds"]
    check(
        set(entries) == {f"E{i:02}" for i in range(1, 9)}
        and entries["E08"] == {"allocation": "B01", "path": "P13", "xyz": [0, 22, 0], "width": 5},
        "E01 through E08 including B01 north service threshold on P13",
    )
    for bid, it in items.items():
        mapping = {eid: v["xyz"] for eid, v in entries.items() if v["allocation"] == bid}
        if mapping != it["entries"] or it["entry"] != (
            mapping.get("E" + bid[1:]) if bid.startswith("B") else None
        ):
            raise ValueError("Allocation entries " + bid)
    for eid, e in entries.items():
        bid, pid, xyz, w = e["allocation"], e["path"], e["xyz"], e["width"]
        route = paths[pid]
        center = Point(xyz[:2])
        edge = footprints[bid].boundary
        # Project actual arc endpoints onto the normal to the incoming path.
        a, b = route["points"]
        nx, ny = (a[1] - b[1]) / dist(a, b), (b[0] - a[0]) / dist(a, b)
        local = edge.intersection(pave.buffer(POINT_TOL)).intersection(center.buffer(w * 0.75))
        if local.geom_type == "MultiLineString":
            local = linemerge(local)
        segments = getattr(local, "geoms", [local])
        spans = [
            [(x - center.x) * nx + (y - center.y) * ny for x, y in seg.coords]
            for seg in segments
            if seg.length > 0
        ]
        full = any(min(s) <= -w / 2 + POINT_TOL and max(s) >= w / 2 - POINT_TOL for s in spans)
        check(
            xyz == pts[eid]["xyz"] == [*b, 0]
            and w == route["width"]
            and center.distance(edge) < 0.001
            and full,
            f"{eid} on {pid} at {bid} with {w:g} m paved interface",
        )
    return pave, footprints


def check_heights(data, pts, pave, footprints, report):
    d = data["dome"]
    tree = data["tree"]
    center = d["center_xyz"][:2]
    check = report.check

    def gap(xy, r, z):
        far = dist(xy, center) + r
        if far > d["radius"]:
            return -1
        return d["height"] * sqrt(1 - (far / d["radius"]) ** 2) - z

    items = data["allocations"]
    gaps = [gap([a["x"], a["y"]], a["radius"], a["top_z"]) for a in items.values()]
    check(
        min(gaps) > 0, f"Allocation tops inside D01 with minimum vertical envelope gap {min(gaps):.2f} m"
    )
    crown_gap = gap(tree["center"], tree["crown_envelope_radius"], tree["top"])
    check(
        0 < tree["crown_base_z"] < tree["top"] and crown_gap > 0,
        f"Tree cylinder under D01 with minimum vertical gap {crown_gap:.2f} m",
    )
    plates = data["tree_building_plates"]
    check(
        [p["id"] for p in plates] == ["L00", "L01", "L02", "L03", "RF"]
        and [p["z"] for p in plates] == [0, 5, 10, 15, 20],
        "All five B01 plate datums",
    )
    for plate in plates:
        key = plate["id"]
        xy, r, z = plate["center"], plate["radius"], plate["z"]
        check(
            plate["opening_radius"] == tree["open_radius"]
            and plate["opening_center"] == tree["center"]
            and pts["B01-" + key]["xyz"] == [*xy, z]
            and dist(xy, tree["center"]) + tree["open_radius"] < r
            and gap(xy, r, z) > 0,
            f"{key} axis, contained tree opening and D01 clearance",
        )
        if key == "L00":
            continue
        shape = disk(xy, r).difference(disk(tree["center"], tree["open_radius"]))
        overlaps = [
            (label, shape.intersection(g).area)
            for label, g in [("W01", footprints["W01"]), ("W02", footprints["W02"]), ("paving", pave)]
        ]
        if any(area > 0.001 for _, area in overlaps):
            report.notes.append(
                f"COORDINATE   B01 {key} plate Z {z:+.2f} m projects over "
                + " and ".join(f"{area:.2f} m² of {label}" for label, area in overlaps if area > 0.001)
                + "."
            )
    b = items["B01"]
    minimum = min(
        dist((b["x"], b["y"]), (it["x"], it["y"])) - b["radius"] - it["radius"]
        for key, it in items.items()
        if key.startswith("W")
    )
    poly_min = min(footprints["B01"].distance(footprints[k]) for k in ("W01", "W02"))
    report.notes.extend(
        [
            f"COORDINATE   B01 to nearest basin at grade {poly_min:.3f} m polygonal and {minimum:.4f} m analytic. P03 passes below L02.",
            "P02 review of structure, roots, headroom and drainage is pending. Plate datums exclude slab depth and services.",
        ]
    )


def check_cad(folder, data, pts, report):
    check = report.check

    def modelspace(name):
        doc = ezdxf.readfile(folder / f"EC-P01-{name}.dxf")
        h = doc.header
        audit = doc.audit()
        check(
            doc.dxfversion == "AC1027"
            and not audit.errors
            and not audit.fixes
            and h["$INSUNITS"] == 6
            and h["$LUNITS"] == 2
            and h["$MEASUREMENT"] == 1
            and tuple(h["$INSBASE"]) == (0, 0, 0),
            f"{name} reopens as R2013 DXF, clean audit, decimal metres with origin unchanged",
        )
        return doc.modelspace()

    plan = modelspace("Site")
    wire = modelspace("Heights-3D")

    def entities(space, kind, layer):
        return list(space.query(f'{kind}[layer=="{layer}"]'))

    def circles(space, layer):
        return sorted([(*obj.dxf.center, obj.dxf.radius) for obj in entities(space, "CIRCLE", layer)])

    d = data["dome"]
    t = data["tree"]
    west, south, east, north = data["extent_xy"]
    check(
        sorted(round(obj.get_measurement(), 6) for obj in entities(plan, "DIMENSION", "A-DIM"))
        == sorted([east - west, north - south, d["radius"] * 2]),
        "All three measured DXF dimensions match the site and D01",
    )
    for space, kind in [(plan, "LWPOLYLINE"), (wire, "POLYLINE")]:

        def vertices(obj, kind=kind):
            if kind == "LWPOLYLINE":
                return [(x, y, obj.dxf.elevation) for x, y in obj.get_points("xy")]
            return [tuple(v.dxf.location) for v in obj.vertices]

        for layer in ["S-BOUNDARY", "L-PAVE"]:
            loops = entities(space, kind, layer)
            for obj in loops:
                v = vertices(obj)
                if (
                    not obj.is_closed
                    or v[0] == v[-1]
                    or any(z != 0 for x, y, z in v)
                    or (kind == "POLYLINE" and obj.dxf.flags != 9)
                ):
                    raise ValueError(
                        f"Expected closed {kind} on {layer} at garden level, no repeated endpoint"
                    )
            if layer == "S-BOUNDARY":
                valid = len(loops) == 1 and Polygon(vertices(loops[0])).equals(box(*data["extent_xy"]))
            else:
                valid = [[list(q[:2]) for q in vertices(obj)] for obj in loops] == [
                    ring[:-1] for ring in data["paving_xy_rings"]
                ]
            check(valid, f"{layer} closed {kind} geometry matches the JSON coordinates")
    arrows = entities(plan, "SOLID", "A-SECTION")
    check(
        len(arrows) == 2
        and all(a.dxf.vtx1.x > max(a.dxf.vtx0.x, a.dxf.vtx2.x) for a in arrows)
        and min(a.dxf.vtx1.y for a in arrows) < 0 < max(a.dxf.vtx1.y for a in arrows),
        "Two east-facing A-A section arrows",
    )
    for space, expected, label in [
        (plan, {tuple(p["xyz"]) for p in pts.values() if p["role"] == "reference"}, "Plan"),
        (wire, {tuple(p["xyz"]) for p in pts.values()}, "3D"),
    ]:
        actual = [tuple(o.dxf.location) for o in entities(space, "POINT", "S-CONTROL")]
        check(
            len(actual) == len(expected) and set(actual) == expected,
            f"{label} control markers agree with all {len(expected)} applicable locations",
        )
    check(
        circles(plan, "A-ENTRY") == sorted((*e["xyz"], 0.35) for e in data["thresholds"].values())
        and {e.dxf.text for e in entities(plan, "TEXT", "A-ENTRY")} == data["thresholds"].keys(),
        "Eight plan entry circles and IDs including E08",
    )
    check(
        all(obj.dxf.center.z == 0 for obj in plan.query("CIRCLE ARC"))
        and all(obj.dxf.elevation == 0 for obj in plan.query("LWPOLYLINE"))
        and all(obj.dxf.start.z == obj.dxf.end.z == 0 for obj in plan.query("LINE")),
        "2D circles, lines and route polylines at Z 0",
    )
    paths = data["paths"]
    axis = "L-PATH-AXIS"
    p = paths["P02"]["parameters"]
    a = paths["P05"]["parameters"]
    check(
        circles(plan, axis) == [(*p["center"], 0, p["radius"])]
        and [
            (*o.dxf.center, o.dxf.radius, o.dxf.start_angle, o.dxf.end_angle)
            for o in entities(plan, "ARC", axis)
        ]
        == [(*a["center"], 0, a["radius"], a["start_deg"], a["end_deg"])]
        and sorted([[list(q) for q in o.get_points("xy")] for o in entities(plan, "LWPOLYLINE", axis)])
        == sorted(r["points"] for r in paths.values() if r["kind"] in ("line", "line_then_cubic")),
        "All thirteen CAD centerlines match sampled lines, circle and arc parameters",
    )
    check(
        circles(plan, "A-DOME") == [(*d["center_xyz"], d["radius"])]
        and (*d["center_xyz"], d["radius"]) in circles(wire, "A-DOME"),
        "D01 spring circle matches J09 in both DXFs",
    )
    plates = data["tree_building_plates"]
    expected = [(*pl["center"], pl["z"], pl["radius"]) for pl in plates] + [
        (*pl["opening_center"], pl["z"], pl["opening_radius"]) for pl in plates
    ]
    check(
        circles(wire, "A-B01") == sorted(expected)
        and circles(plan, "A-UPPER") == sorted((*pl["center"], 0, pl["radius"]) for pl in plates[1:])
        and circles(plan, "A-ATRIUM") == [(*t["center"], 0, t["open_radius"])],
        "B01 upper projections, plate edges and openings on all five levels",
    )
    forum = data["forum_floor"]
    for k, it in data["allocations"].items():
        x, y, r, z, top = [it[q] for q in ("x", "y", "radius", "base_z", "top_z")]
        layer = "L-BASIN" if k.startswith("W") else "A-OPEN" if k in ("B05", "B06") else "A-BUILDING"
        levels = circles(wire, "L-BASIN" if k.startswith("W") else "A-" + k)
        if k == "B06":
            bounds = (
                (x, y, top, r) in levels
                and (x, y, z, forum["radius"]) in levels
                and (x, y, 0, forum["radius"]) in circles(plan, "A-OPEN")
            )
        elif k == "B07":
            bounds = (x, y, z, r) in levels and any(
                dist(v.dxf.location, (x, y, top)) < 1e-6
                for line in entities(wire, "POLYLINE", "A-B07")
                for v in line.vertices
            )
        elif k == "B01":
            bounds = (x, y, z, r) in levels and max(q[2] for q in levels) == top
        else:
            bounds = all((x, y, elev, r) in levels for elev in (z, top))
        check(
            (x, y, 0, r) in circles(plan, layer) and bounds, f"{k} plan footprint and 3D limiting levels"
        )
    crown = circles(wire, "L-TREE")
    sides = entities(wire, "LINE", "L-TREE")
    check(
        crown == [(*t["center"], z, t["crown_envelope_radius"]) for z in (t["crown_base_z"], t["top"])]
        and len(sides) == 8
        and all(
            line.dxf.start.z == t["crown_base_z"]
            and line.dxf.end.z == t["top"]
            and line.dxf.start.xy == line.dxf.end.xy
            and abs(dist(tuple(line.dxf.start)[:2], t["center"]) - t["crown_envelope_radius"]) < 1e-6
            for line in sides
        ),
        "L-TREE rings and vertical limits match JSON crown base, top and radius",
    )
    heights = [v.dxf.location.z for line in wire.query("POLYLINE") for v in line.vertices]
    heights.extend(o.dxf.center.z for o in wire.query("CIRCLE"))
    heights.extend(p.z for line in wire.query("LINE") for p in [line.dxf.start, line.dxf.end])
    check(
        (min(heights), max(heights)) == (forum["z"], d["height"]),
        f"Wireframe spans {min(heights):+.2f} to {max(heights):+.2f} m",
    )


def bounds(obj):
    return tuple(obj[k] / PT_PER_MM for k in ("x0", "top", "x1", "bottom"))


def matches(observed, expected):
    return len(observed) == len(expected) and all(
        abs(a - b) <= PAPER_TOL for a, b in zip(observed, expected)
    )


def check_scale(pg, words, report):
    idx = pg.page_number
    x, y, n, width, h = [(29, 398, 5, 20, 2.55), (29, 400.2, 5, 20, 2.55), (27, 228, 4, 25, 2.6)][
        idx - 1
    ]
    blocks = sorted(
        bounds(r) for r in pg.rects if r["stroke"] and abs(r["top"] / PT_PER_MM - y) < PAPER_TOL
    )
    valid = len(blocks) == n and all(
        matches(b, (x + i * width, y, x + (i + 1) * width, y + h)) for i, b in enumerate(blocks)
    )
    ticks = [
        s for s, u, v in sorted(words, key=lambda row: row[1]) if x - 3 < u < x + 104 and y - 6 < v < y
    ]
    report.check(
        valid and ticks == [str(10 * i) for i in range(n + 1)] + ["m"],
        f"MP-0{idx} scale bar, {n} blocks and tick labels from 0 to {n * 10} m across 100 mm",
    )


def check_plan_page(pg, words, data, pts, report):
    idx = pg.page_number
    label = f"MP-0{idx}"
    west, south, east, north = data["extent_xy"]
    frames = [bounds(obj) for obj in pg.rects if obj["stroke"] and obj["dash"][0]]
    report.check(
        len(frames) == 1
        and matches(frames[0], (29, 65, 29 + 2 * (east - west), 65 + 2 * (north - south))),
        f"{label} site boundary at 1:500 measures {2 * (east - west):g} × {2 * (north - south):g} mm",
    )
    x0, y0, _, _ = frames[0]

    def paper(x, y):
        return x0 + 2 * (x - west), y0 + 2 * (north - y)

    ids = set(data["allocations"]) | {"D01", "E08"}
    if idx == 2:
        ids.update(["CP1", "CP2", "CP3", "G01", "G02", "G03", "G04"])
    viewport = [(s, u, v) for s, u, v in words if u < 400 and 62 <= v <= 388]
    for key in sorted(ids):
        target = paper(*pts[key]["xyz"][:2])
        limit = 34 if key == "B01" else 16
        if not any(s == key and dist((u, v), target) < limit for s, u, v in viewport):
            raise ValueError(f"{label} missing map label {key} near its coordinate")
    report.check(
        all(
            any(s == key and 409 <= u < 427 and 60 < v < 196 for s, u, v in words)
            for key in data["allocations"]
        ),
        f"{label} all allocation IDs in both viewport and schedule, D01 and E08 located on map",
    )
    triangles = [
        tuple(q / PT_PER_MM for q in obj["pts"][0])
        for obj in pg.curves
        if obj["fill"] and len(obj["pts"]) == 4
    ]
    for key, entry in data["thresholds"].items():
        item = data["allocations"][entry["allocation"]]
        x, y, _ = entry["xyz"]
        dx, dy = item["x"] - x, item["y"] - y
        norm = hypot(dx, dy)
        tip = paper(x + 0.6 * dx / norm, y + 0.6 * dy / norm)
        if not any(matches(point, tip) for point in triangles):
            raise ValueError(f"{label} threshold triangle {key}")
    report.check(
        any(s == "E08" and x > 409 for s, x, y in words),
        f"{label} eight oriented entry symbols and service note",
    )
    if idx == 1:
        values = {s for s, u, v in words if u > 409 and 310 < v < 344}
        report.check(
            {f"{(east - west) * (north - south):,.0f}", f"{pi * data['dome']['radius'] ** 2:,.0f}"}
            <= values,
            "MP-01 site and D01 projected areas agree with dimensions",
        )


def check_section(pg, words, data, pave, report):
    check = report.check
    _, south, _, north = data["extent_xy"]
    d = data["dome"]
    _, cy, _ = d["center_xyz"]
    shapes = [bounds(c) for c in pg.curves if c["stroke"] and c["width"] / PT_PER_MM > 200]
    shapes.sort(key=lambda x: x[2] - x[0], reverse=True)
    check(
        len(shapes) == 2
        and matches(
            shapes[0], (27, 195, 27 + 2.5 * (north - south), 195 - 2.5 * data["forum_floor"]["z"])
        ),
        "MP-03 ground profile span and forum depth at 1:400",
    )
    left, grade, _, _ = shapes[0]

    def X(y):
        return left + 2.5 * (north - y)

    def Z(z):
        return grade - 2.5 * z

    check(
        matches(shapes[1], (X(cy + d["radius"]), Z(d["height"]), X(cy - d["radius"]), grade)),
        "MP-03 D01 projected span and height at equal scales",
    )
    tree = data["tree"]
    r = tree["crown_envelope_radius"]
    lo, hi = tree["crown_base_z"], tree["top"]
    boxes = [bounds(o) for o in pg.rects if o["stroke"] and o["dash"][0]]
    check(
        len(boxes) == 1 and matches(boxes[0], (X(r), Z(hi), X(-r), Z(lo))),
        f"MP-03 crown box matches JSON and CAD, Z {lo:+g} to {hi:+g} m, {5 * r:g} × {2.5 * (hi - lo):g} mm on paper",
    )
    cut = pave.intersection(LineString([(0, south), (0, north)]))
    intervals = sorted((g.bounds[1], g.bounds[3]) for g in getattr(cut, "geoms", [cut]) if g.length > 0)
    expected = sorted((X(hi), grade - 0.85, X(lo), grade - 0.85) for lo, hi in intervals)
    observed = sorted(
        bounds(line) for line in pg.lines if line["stroking_color"] == (0.733333, 0.521569, 0.282353)
    )
    check(
        len(observed) == len(expected) and all(matches(a, b) for a, b in zip(observed, expected)),
        "MP-03 paving matches X = 0 polygon cut at Y "
        + ", ".join(f"[{a:g}, {b:g}]" for a, b in intervals)
        + " m",
    )
    check(
        any(abs(b - data["thresholds"]["E06"]["xyz"][1]) < POINT_TOL for a, b in intervals),
        "South paving reaches the E06 forum rim",
    )
    slabs = [
        bounds(r) for r in pg.rects if r["fill"] and abs(r["height"] / PT_PER_MM - 1.07) < PAPER_TOL
    ]
    for pl in data["tree_building_plates"]:
        x, y = pl["center"]
        chord = sqrt(pl["radius"] ** 2 - x**2)
        z = Z(pl["z"])
        for sign in [-1, 1]:
            x1, x2 = sorted([X(y + sign * chord), X(sign * pl["opening_radius"])])
            if not any(matches(obj, (x1, z, x2, z + 1.07)) for obj in slabs):
                raise ValueError("MP-03 plate cut " + pl["id"])
    check(len(slabs) == 10, "MP-03 floor plate edges, openings and elevations")
    for key, r in data["paths"].items():
        row = [v for s, u, v in words if s == key and 218 < u < 251 and 267 < v < 352]
        if len(row) != 1 or not any(
            s == f"{r['width']:g}" and 350 < u < 364 and abs(v - row[0]) < 1 for s, u, v in words
        ):
            raise ValueError(f"MP-03 walk table {key}")
    check(len(data["paths"]) == 13, "MP-03 all thirteen walk IDs and widths match JSON")


def check_pdf(path, data, pts, pave, report):
    with pdfplumber.open(path) as pdf:
        report.check(
            len(pdf.pages) == 3
            and all(matches((p.width / PT_PER_MM, p.height / PT_PER_MM), (594, 420)) for p in pdf.pages),
            "Three A2 landscape sheets. PDF coordinate tolerance 0.002 mm",
        )
        for pg in pdf.pages:
            fonts = {c["fontname"].split("+")[-1] for c in pg.chars}
            report.check(
                fonts == {"LiberationSans", "LiberationSans-Bold", "LiberationSerif", "LiberationMono"},
                f"MP-0{pg.page_number} four Liberation typefaces",
            )
            words = [
                (w["text"], (w["x0"] + w["x1"]) / 2 / PT_PER_MM, w["top"] / PT_PER_MM)
                for w in pg.extract_words()
            ]
            check_scale(pg, words, report)
            if pg.page_number < 3:
                check_plan_page(pg, words, data, pts, report)
            else:
                check_section(pg, words, data, pave, report)


def render_preview(pdf_path):
    """Return an independent RGB copy before closing PDFium's page and bitmap."""
    with pdfium.PdfDocument(pdf_path) as doc:
        page = doc[0]
        try:
            bitmap = page.render(scale=100 / 72)
            try:
                return bitmap.to_pil().convert("RGB")
            finally:
                bitmap.close()
        finally:
            page.close()


def check_preview(preview, pdf, report):
    with Image.open(preview) as img:
        report.check(
            img.format == "PNG"
            and img.mode == "RGB"
            and img.size == (2339, 1654)
            and all(abs(q - 100) < 0.01 for q in img.info.get("dpi", (0, 0))),
            "MP-01 RGB preview at 100 dpi, 2339 × 1654 px",
        )
        with render_preview(pdf) as fresh:
            report.check(
                fresh.size == img.size and fresh.tobytes() == img.tobytes(),
                "PNG pixels match a fresh PDFium raster of saved MP-01 exactly",
            )


def verify(folder, require_png=False, *, geometry=None):
    folder = Path(folder)
    report = Report()
    data = json.loads(read_text(geometry if geometry is not None else folder / "EC-P01-Geometry.json"))
    pts = check_register(folder, data, report)
    pave, footprints = check_ground(data, pts, report)
    check_heights(data, pts, pave, footprints, report)
    check_cad(folder, data, pts, report)
    pdf = folder / "EC-P01-Master-Plan.pdf"
    check_pdf(pdf, data, pts, pave, report)
    preview = folder / "EC-P01-Plan.png"
    if require_png or preview.exists():
        check_preview(preview, pdf, report)
    else:
        report.notes.append("Preview omitted. Use --require-png to enforce delivery of the PNG.")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "folder", type=Path, nargs="?",
        help="Verify a self-contained build directory. Omit to check the workspace.",
    )
    parser.add_argument("--require-png", action="store_true")
    options = parser.parse_args()
    if options.folder is None:
        root = Path(__file__).resolve().parents[2]
        report = verify(
            root / "docs/master-plan",
            require_png=True,
            geometry=root / "packages/eco-campus/assets/geometry/EC-P01-Geometry.json",
        )
    else:
        report = verify(options.folder, options.require_png)
    print(report, end="")
