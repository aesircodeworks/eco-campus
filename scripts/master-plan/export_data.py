"""Machine-readable exchange files, UTF-8 without BOM and LF throughout."""

import csv
import json
from math import pi

from model import Plan, rings


def export_data(plan: Plan, out):
    def savecsv(name, fields, rows):
        with (out / f"EC-P01-{name}.csv").open("w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(fields)
            writer.writerows(rows)

    dx, dy, radius, height = plan.D
    pts, items, raw, plates, routes = plan.pts, plan.items, plan.raw, plan.plates, plan.routes
    forum = items["B06"]
    data = {
        "project": "Eco Campus",
        "revision": "P01",
        "correction": 1,
        "date": "2026-12-12",
        "status": "Proposed dimensions for concept coordination only. No survey, geographic control, site verification or construction approval.",
        "frame": {
            "name": "EC-LOCAL",
            "unit": "m",
            "origin": "Tree axis at nominal garden paving",
            "axes": ["+X project east", "+Y project north", "+Z up"],
            "handedness": "right",
            "geographic_crs": None,
            "true_north_rotation": None,
            "geodetic_elevation": None,
            "grid_x": plan.gridX,
            "grid_y": plan.gridY,
            "transform_y_up": ["X", "Z", "-Y"],
            "cad_units_per_m": 1,
        },
        "extent_xy": plan.site.bounds,
        "dome": {
            "id": "D01",
            "center_xyz": [dx, dy, 0],
            "radius": radius,
            "height": height,
            "profile": "upper ellipsoid",
            "equation": f"((X{-dx:+g})^2+(Y{-dy:+g})^2)/{radius}^2 + (Z/{height})^2 = 1, Z>=0",
        },
        "points": [
            {"id": k, "name": n, "xyz": [x, y, z], "grid": g, "role": ty} for k, n, x, y, z, g, ty in pts
        ],
        "allocations": items,
        "tree": {
            "center": [0, 0],
            "open_radius": plan.rootR,
            "crown_envelope_radius": plan.crownR,
            "crown_base_z": plan.crownBaseZ,
            "top": plan.crownZ,
        },
        "forum_floor": {
            "center": [forum["x"], forum["y"]],
            "radius": plan.forum_radius,
            "z": forum["base_z"],
            "rim_z": forum["top_z"],
        },
        "tree_building_plates": [
            {
                "id": k,
                "center": [x, y],
                "radius": r,
                "z": z,
                "opening_center": [0, 0],
                "opening_radius": plan.rootR,
            }
            for k, x, y, r, z in plates
        ],
        "thresholds": {
            eid: {"allocation": bid, "path": rid, "xyz": [x, y, 0], "width": routes[rid]["width"]}
            for eid, (bid, rid, x, y) in plan.thresholds.items()
        },
        "paths": routes,
        "paving_xy_rings": rings(plan.pave),
        "paving_note": "First ring exterior, rest holes. XY metres, Z=0. Paths use degrees counterclockwise from +X. For a line_then_cubic, first point runs to controls[0], followed by one cubic Bezier using all four controls.",
        "areas_m2": {n: round(v, 3) for n, v in plan.areas},
        "area_note": "Hybrid ground accounting in m². Program and water use analytic circles, excluding the tree opening from B01. Paving uses the clipped union polygon. Landscape reserve is the site area less these three uses and includes the tree opening. The dome is an overlay. With 96 chord segments per quadrant, the independent polygonal reserve may differ by up to 0.20 m².",
    }
    (out / "EC-P01-Geometry.json").write_text(
        json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    savecsv("Control", ["id", "name", "X_east_m", "Y_north_m", "Z_up_m", "grid_if_exact", "role"], pts)
    savecsv(
        "Schedule",
        [
            "id",
            "name",
            "center_X_m",
            "center_Y_m",
            "diameter_m",
            "base_Z_m",
            "top_Z_m",
            "net_plan_m2",
            "basis",
        ],
        [[k, n, x, y, r * 2, z, t, items[k]["plan_area_m2"], ty] for k, n, x, y, r, z, t, ty in raw]
        + [
            [
                "D01",
                "Dome projection",
                dx,
                dy,
                radius * 2,
                0,
                height,
                round(pi * radius**2, 3),
                "overlay only",
            ]
        ],
    )
    savecsv(
        "Routes",
        [
            "id",
            "name",
            "width_m",
            "centerline_length_m",
            "start_X_m",
            "start_Y_m",
            "end_X_m",
            "end_Y_m",
            "Z_m",
            "type",
        ],
        [
            [k, r["name"], r["width"], r["length"], *r["points"][0], *r["points"][-1], 0, r["kind"]]
            for k, r in routes.items()
        ],
    )
