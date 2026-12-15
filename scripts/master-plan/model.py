"""Single source of design inputs and derived geometry. No exports on import."""

from dataclasses import dataclass
from math import atan2, cos, degrees, dist, pi, radians, sin, sqrt

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union


def cut(v):
    return round(float(v), 6) + 0.0


def xy(p):
    return list(map(cut, p))


def polar(x, y, r, a):
    return x + cos(radians(a)) * r, y + sin(radians(a)) * r


def disk(x, y, r):
    return Point(x, y).buffer(r, quad_segs=96)


def coords(g):
    return [xy(v) for v in g.coords]


def rings(g):
    return [coords(g.exterior)] + [coords(r) for r in g.interiors]


@dataclass
class Plan:
    site: Polygon
    dome: Polygon
    D: tuple
    raw: list
    items: dict
    plates: list
    rootR: float
    crownR: float
    crownBaseZ: float
    crownZ: float
    forum_radius: float
    projection: Polygon
    circles: dict
    foot: dict
    routes: dict
    segs: dict
    pave: Polygon
    ref: list
    thresholds: dict
    gridX: dict
    gridY: dict
    areas: list
    pts: list

    def disp_grid(self, x, y):
        return grid_label(x, y, self.gridX, self.gridY)

    def shell(self, x, y):
        x0, y0, r, h = self.D
        return h * sqrt(max(0, 1 - ((x - x0) ** 2 + (y - y0) ** 2) / r**2))

    def section_paving(self):
        """Section A-A, through X=0. Derive from the finished pavement, including junctions."""
        _, south, _, north = self.site.bounds
        cut = self.pave.intersection(LineString([(0, south), (0, north)]))
        parts = getattr(cut, "geoms", [cut])
        return sorted((part.bounds[1], part.bounds[3]) for part in parts if part.length > 0)


def grid_label(x, y, gridX, gridY):
    xs = {v: k for k, v in gridX.items()}
    ys = {v: k for k, v in gridY.items()}
    return xs[x] + ys[y] if x in xs and y in ys else ""


def build_model():
    SITE = [-90, -90, 90, 70]
    site = box(*SITE)
    west, south, east, north = SITE
    D = (0, -10, 70, 48)
    dome = disk(*D[:3])
    dx, dy, dr, dh = D
    raw = [
        ("B01", "Tree building", 0, 0, 22, 0, 20, "ground plate with central opening"),
        ("B02", "Focus Zone", -45, -3, 11, 0, 5, "pavilion"),
        ("B03", "Innovation Hub", 45, -3, 12, 0, 5, "pavilion"),
        ("B04", "Connect Lounge", 32, -44, 10, 0, 4.5, "pavilion"),
        ("B05", "Design table", -32, -44, 10, 0, 0, "open work deck"),
        ("B06", "Circular forum", 0, -44, 12, -1.5, 0, "sunken seating bowl"),
        ("B07", "Secondary dome", 36, 27, 10, 0, 10, "hemisphere, use open"),
        ("W01", "West basin", -14, -22, 3.5, -0.15, 0, "water surface to rim"),
        ("W02", "East basin", 14, -22, 3.5, -0.15, 0, "water surface to rim"),
    ]
    items = {
        row[0]: dict(zip(["id", "name", "x", "y", "radius", "base_z", "top_z", "type"], row))
        for row in raw
    }
    plates = [
        ("L00", 0, 0, 22, 0),
        ("L01", 4, 0, 22, 5),
        ("L02", -3, -2, 22, 10),
        ("L03", 0, 0, 16, 15),
        ("RF", 0, 0, 17, 20),
    ]
    rootR = 8
    crownR = 16
    crownBaseZ = 22
    crownZ = 36
    court = disk(0, 0, rootR)
    plateShape = [disk(x, y, r).difference(court) for k, x, y, r, z in plates]
    projection = unary_union(plateShape)
    circles = {k: disk(x, y, r) for k, n, x, y, r, *_ in raw}
    foot = {**circles, "B01": plateShape[0]}
    forum_radius = 6
    forum = items["B06"]
    # Each route is an XY centerline at Z0. Extend paving to the curved perimeter at its full width.
    routes = {}

    def add(i, name, width, kind, params, points):
        routes[i] = {
            "id": i,
            "name": name,
            "width": width,
            "z": 0,
            "kind": kind,
            "parameters": params,
            "points": [xy(j) for j in points],
        }

    def line(i, n, w, a, b):
        add(i, n, w, "line", {}, [a, b])

    def arc(i, n, w, x, y, r, a, b):
        add(
            i,
            n,
            w,
            "arc" if b - a < 360 else "circle",
            {"center": [x, y], "radius": r, "start_deg": a, "end_deg": b},
            [
                polar(x, y, r, q)
                for q in sorted(
                    set(range(a, b + 1)) | ({degrees(atan2(18, 24))} if i == "P05" else set())
                )
            ],
        )

    line("P01", "Arrival", 6, (0, south), (0, -62))
    arc("P02", "Forum loop", 4, 0, -44, 18, 0, 360)
    line("P03", "Tree entry", 6, (0, -26), (0, -items["B01"]["radius"]))
    line("P04", "Forum rim access", 4, (0, -62), (0, forum["y"] - forum["radius"]))
    arc("P05", "Garden arc", 4, 0, 0, 30, 0, 180)
    for side, k in [(-1, "P06"), (1, "P07")]:
        s = side
        cp = [(s * 30, -3), (s * 30, -29), (s * 18, -23), (s * 18, -44)]

        def bez(t, cp=cp):
            a, b, c, d = cp
            return tuple(
                (1 - t) ** 3 * a[j]
                + 3 * t * (1 - t) ** 2 * b[j]
                + 3 * t * t * (1 - t) * c[j]
                + t**3 * d[j]
                for j in (0, 1)
            )

        add(
            k,
            ("West" if side < 0 else "East") + " garden walk",
            4,
            "line_then_cubic",
            {"controls": cp},
            [(s * 30, 0)] + [bez(i / 128) for i in range(129)],
        )
    line("P08", "Focus link", 3, (-30, -3), (-34, -3))
    line("P09", "Innovation link", 3, (30, -3), (33, -3))
    line("P10", "Lounge link", 3, (18, -44), (22, -44))
    line("P11", "Design link", 3, (-18, -44), (-22, -44))
    line("P12", "Dome link", 3, (24, 18), (28, 21))
    line("P13", "Service approach", 5, (0, north), (0, items["B01"]["radius"]))

    # Entry ID maps to receiving allocation and route. Keep B01's primary E01 and secondary E08.
    links = {
        "E01": ("B01", "P03"),
        "E02": ("B02", "P08"),
        "E03": ("B03", "P09"),
        "E04": ("B04", "P10"),
        "E05": ("B05", "P11"),
        "E06": ("B06", "P04"),
        "E07": ("B07", "P12"),
        "E08": ("B01", "P13"),
    }
    thresholds = {eid: (bid, rid, *routes[rid]["points"][-1]) for eid, (bid, rid) in links.items()}
    segs = {k: LineString(row["points"]) for k, row in routes.items()}
    # Build a single paving polygon. Trim the area at the forum and at pavilion thresholds.
    surfs = {
        k: g.buffer(routes[k]["width"] / 2, cap_style="flat", join_style="round", quad_segs=16)
        for k, g in segs.items()
    }
    for _, key in links.values():
        path = routes[key]
        a, b = path["points"]
        u = tuple(b[j] + (b[j] - a[j]) / dist(a, b) for j in (0, 1))
        surfs[key] = LineString([a, u]).buffer(path["width"] / 2, cap_style="flat")
    # Analytic limits for circular walk and a common vertex at each cardinal axis.
    for key in ("P02", "P05"):
        settings = routes[key]["parameters"]
        x, y = settings["center"]
        r = settings["radius"]
        half = routes[key]["width"] / 2
        ring = disk(x, y, r + half).difference(disk(x, y, r - half))
        if key == "P05":
            ring = ring.intersection(box(west, y, east, north))
        surfs[key] = ring
    pave = (
        unary_union(list(surfs.values()))
        .intersection(site)
        .difference(unary_union(list(circles.values())))
    )
    ref = [
        ("O", "Tree axis / local origin", 0, 0, 0),
        ("D01", "Main dome plan center", dx, dy, 0),
        ("G01", "South site entrance", 0, south, 0),
        ("G02", "South dome portal axis", dx, dy - dr, 0),
        ("G03", "North dome portal axis", dx, dy + dr, 0),
        ("G04", "North service entrance", 0, north, 0),
        ("CP1", "Southwest control", -80, -80, 0),
        ("CP2", "Southeast control", 80, -80, 0),
        ("CP3", "Northwest control", -80, 60, 0),
        ("SW", "Southwest corner", west, south, 0),
        ("SE", "Southeast corner", east, south, 0),
        ("NE", "Northeast corner", east, north, 0),
        ("NW", "Northwest corner", west, north, 0),
    ]
    gridX = {chr(65 + i): x for i, x in enumerate(range(west, east + 1, 10))}
    gridY = {f"{i + 1:02}": y for i, y in enumerate(range(south, north + 1, 10))}

    def disp_grid(x, y):
        return grid_label(x, y, gridX, gridY)

    net_area = {
        k: pi * (item["radius"] ** 2 - (rootR**2 if k == "B01" else 0)) for k, item in items.items()
    }
    areas = [
        ("Program", sum(net_area[k] for k in items if k.startswith("B"))),
        ("Open water", sum(net_area[k] for k in items if k.startswith("W"))),
        ("Paving", pave.area),
        ("Landscape reserve", site.area - sum(net_area.values()) - pave.area),
    ]

    for key, item in items.items():
        entries = {eid: [x, y, 0] for eid, (bid, rid, x, y) in thresholds.items() if bid == key}
        # Preserve P01's primary entry for existing importers.
        item.update(
            plan_area_m2=round(net_area[key], 3),
            entry=next(iter(entries.values()), None),
            entries=entries,
        )
    for key, path in routes.items():
        length = segs[key].length
        if path["kind"] in ("circle", "arc"):
            p = path["parameters"]
            length = p["radius"] * radians(p["end_deg"] - p["start_deg"])
        path["length"] = round(length, 4)
    pts = [[k, n, x, y, z, disp_grid(x, y), "reference"] for k, n, x, y, z in ref]
    pts += [
        [k, n, x, y, z, disp_grid(x, y), "center at base/surface"] for k, n, x, y, r, z, t, ty in raw
    ]
    pts += [
        [eid, bid + " meeting point on " + rid, x, y, 0, disp_grid(x, y), "rim or threshold"]
        for eid, (bid, rid, x, y) in thresholds.items()
    ]
    pts += [
        ["B01-" + k, "Plate center axis", x, y, z, disp_grid(x, y), "axis through void"]
        for k, x, y, r, z in plates
    ]
    pts += [
        ["D01-A", "Dome apex", dx, dy, dh, disp_grid(dx, dy), "apex"],
        ["T01-A", "Tree study top", 0, 0, crownZ, disp_grid(0, 0), "envelope"],
    ]
    return Plan(
        site,
        dome,
        D,
        raw,
        items,
        plates,
        rootR,
        crownR,
        crownBaseZ,
        crownZ,
        forum_radius,
        projection,
        circles,
        foot,
        routes,
        segs,
        pave,
        ref,
        thresholds,
        gridX,
        gridY,
        areas,
        pts,
    )
