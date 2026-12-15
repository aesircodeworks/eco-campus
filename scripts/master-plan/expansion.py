"""Generate the MP-X01 coordination overlay. No edits to the P01 model."""

import argparse
import csv
import pypdfium2 as pdfium
from pypdf import PdfReader
import hashlib
import json
import math
import random
from pathlib import Path

import ezdxf
from shapely.geometry import LineString, box, Point
from shapely.ops import unary_union
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/master-plan"


def build(OUT):
    if not __debug__:
        raise RuntimeError("Please run without -O so the coordination checks are active")
    OUT.mkdir(exist_ok=True, parents=True)
    if any(OUT.iterdir()):
        raise FileExistsError(f"Choose an empty output folder instead of {OUT}")
    SRC = ROOT / "packages/eco-campus/assets/geometry/EC-P01-Geometry.json"
    base = json.loads(SRC.read_text())
    assert (base["revision"], base["correction"], base["extent_xy"]) == ("P01", 1, [-90, -90, 90, 70])
    controls = {p["id"]: p["xyz"] for p in base["points"]}
    for key, xy in dict(O=[0, 0], G01=[0, -90], G02=[0, -80], G03=[0, 60], G04=[0, 70]).items():
        assert controls[key] == xy + [0]
    assert base["thresholds"]["E01"]["xyz"] == [0, -22, 0] and base["thresholds"]["E08"]["xyz"] == [
        0,
        22,
        0,
    ]
    assert base["dome"]["center_xyz"] == [0, -10, 0] and base["dome"]["radius"] == 70
    assert base["paths"]["P02"]["width"] == 4 and base["allocations"]["B06"]["radius"] == 12

    bounds = [-300, -250, 300, 250]
    site = box(*bounds)
    zones = {}
    pads = {}
    paths = {}

    def zone(code, name, rect):
        zones[code] = dict(name=name, rect=rect, area_m2=box(*rect).area)

    def pad(code, name, area, xy, width, depth):
        x, y = xy
        pads[code] = dict(
            name=name, zone=area, rect=[x - width / 2, y - depth / 2, x + width / 2, y + depth / 2]
        )

    def route(code, name, access, width, points):
        paths[code] = dict(
            name=name,
            access=access,
            width_m=width,
            xy=points,
            length_m=round(LineString(points).length, 3),
        )

    zone("C", "Original P01", base["extent_xy"])
    zone("A", "Air arrival", [-70, -230, 70, -158])
    zone("B", "Rain field station", [-164, -158, -72, -102])
    zone("V", "Forest village", [-242, 88, -74, 206])
    zone("F", "Food production", [14, 122, 112, 200])
    zone("S", "Receiving and repair", [134, 52, 212, 114])
    zone("E", "Energy study", [136, 122, 212, 200])
    zone("W", "Water and recovery", [136, -76, 212, 12])
    pad("A1", "Arrival pavilion", "A", (0, -176), 56, 20)
    pad("A2", "Aircraft interface study only", "A", (0, -209), 70, 34)
    pad("B1", "Rain lab and demonstration deck", "B", (-117, -131), 42, 24)
    pad("B2", "Field instruments", "B", (-150, -131), 10, 16)
    pad("V1", "Kitchen, shared meals and lounge", "V", (-99, 153), 18, 18)
    pad("V2", "Care and laundry", "V", (-155, 98), 40, 12)
    homes = []
    for row, y in enumerate([121, 153, 185]):
        stop = 5 if row == 1 else 6
        for x in [-214, -191, -168, -145, -122, -99][:stop]:
            code = f"H{len(homes)+1:02d}"
            homes.append(code)
            pad(code, "Two single bedrooms", "V", (x, y), 12, 10)
            route("D" + code[1:], "Front path " + code, "Private", 2, [(x, y - 11), (x, y - 5)])
        route(
            "L" + str(row + 1),
            "Village lane " + str(row + 1),
            "Private",
            2.4,
            [(-214, y - 11), (-80, y - 11)],
        )
    pad("F1", "Growing house west", "F", (38, 163), 30, 56)
    pad("F2", "Growing house east", "F", (88, 163), 30, 56)
    pad("F3", "Harvest and wash", "F", (63, 132), 14, 10)
    pad("S1", "Receiving and stores", "S", (167, 77), 46, 20)
    pad("S2", "Workshop", "S", (199, 77), 12, 20)
    pad("E1", "Solar study", "E", (159, 163), 34, 56)
    pad("E2", "Storage and controls", "E", (195, 145), 22, 28)
    pad("W1", "Water treatment study", "W", (161, -8), 30, 24)
    pad("W2", "Storm hold study", "W", (161, -50), 30, 30)
    pad("W3", "Recovery and outbound waste", "W", (195, -46), 18, 32)
    route(
        "T1",
        "Canopy walk",
        "Public",
        4,
        [(0, -166), (0, -152), (-23, -140), (-23, -122), (0, -103), (0, -90)],
    )
    route("T2", "Rain study spur", "Hosted", 2.4, [(-23, -131), (-96, -131)])
    route(
        "R1",
        "Home to north junction",
        "Resident",
        3,
        [(-90, 153), (-80, 153), (-50, 153), (-50, 104), (-28, 82), (0, 82)],
    )
    route("R2", "Village spine", "Private", 3, [(-80, 110), (-80, 142), (-80, 153), (-80, 174)])
    route("R3", "Care access", "Private", 2, [(-155, 104), (-155, 110)])
    route(
        "S3",
        "Freight to receiving",
        "Service",
        5,
        [(28, -178), (230, -178), (230, -46), (230, -8), (230, 95), (195, 95), (167, 95)],
    )
    route("S4", "Receiving to junction", "Service", 5, [(167, 95), (63, 95), (0, 95), (0, 82)])
    route("J1", "Managed north approach", "Shared", 5, [(0, 82), (0, 70)])
    route("S5", "Food link", "Service", 3, [(63, 95), (63, 127)])
    route("S6", "Power link", "Service", 3, [(195, 95), (195, 131)])
    route("S7", "Water link", "Service", 3, [(230, -8), (176, -8)])
    route("S8", "Recovery link", "Service", 3, [(230, -46), (204, -46)])
    route("S9", "Receiving dock", "Service", 4, [(167, 95), (167, 87)])
    route("S10", "Workshop link", "Service", 3, [(199, 95), (199, 87)])

    # In-zone links only. No ground route crosses into an aircraft operating area.
    route("A3", "Provisional covered handoff", "Hosted", 4, [(0, -192), (0, -186)])
    route("B3", "Instrument link", "Hosted", 2, [(-138, -131), (-145, -131)])
    route("F4", "West harvest", "Service", 2, [(56, 132), (47, 132), (47, 135)])
    route("F5", "East harvest", "Service", 2, [(70, 132), (79, 132), (79, 135)])
    route("E3", "Solar maintenance", "Service", 2, [(184, 145), (176, 145)])
    route("W4", "Storm inspection", "Service", 2, [(161, -20), (161, -35)])

    def shapes(items):
        return {k: box(*v["rect"]) for k, v in items.items()}

    zr, pr = shapes(zones), shapes(pads)
    lines = {k: LineString(v["xy"]) for k, v in paths.items()}
    strips = {
        k: v.buffer(paths[k]["width_m"] / 2, cap_style="flat", join_style="mitre")
        for k, v in lines.items()
    }
    for shapeset in (zr, pr):
        for k, g in shapeset.items():
            assert site.contains(g)
            assert all(k == j or g.disjoint(h) for j, h in shapeset.items()), k
    for k, v in pads.items():
        assert zr[v["zone"]].contains(pr[k]), k
    for k, g in strips.items():
        assert site.contains(g) and g.intersection(zr["C"]).area < 1e-7, k
        assert all(g.intersection(p).area < 1e-7 for p in pr.values()), k
    for prefix in ["T1", "T2", "R1", "R2"]:
        for k, v in paths.items():
            if v["access"] == "Service":
                if (prefix, k) == ("R1", "S4"):
                    assert box(-3, 79, 3, 85).covers(strips[prefix].intersection(strips[k]))
                else:
                    assert strips[prefix].disjoint(strips[k]), (prefix, k)
    assert lines["R1"].touches(lines["J1"]) and lines["S4"].touches(lines["J1"])
    for h in homes:
        i = h[1:]
        assert pr[h].touches(lines["D" + i])
        assert any(lines["D" + i].touches(lines["L" + str(l)]) for l in (1, 2, 3))
    for k in ["L1", "L2", "L3", "R1"]:
        assert lines[k].intersects(lines["R2"])
    assert len(homes) * 2 == 34
    for k, v in [("T1", "G01"), ("J1", "G04")]:
        assert list(lines[k].coords[-1]) == controls[v][:2]
    for a, b in [
        ("T1", "T2"),
        ("S3", "S4"),
        ("S3", "S7"),
        ("S3", "S8"),
        ("S4", "S5"),
        ("S3", "S6"),
        ("S3", "S9"),
        ("S3", "S10"),
    ]:
        assert lines[a].intersects(lines[b])
    for k, p in [
        ("A1", "T1"),
        ("A1", "S3"),
        ("B1", "T2"),
        ("V1", "R1"),
        ("V2", "R3"),
        ("F3", "S5"),
        ("S1", "S9"),
        ("S2", "S10"),
        ("E2", "S6"),
        ("W1", "S7"),
        ("W3", "S8"),
    ]:
        assert lines[p].touches(pr[k]), k
    for k, p in pr.items():
        assert any(v.touches(p) for v in lines.values()), k
    envelopes = unary_union(list(zr.values()))
    links = unary_union(list(strips.values())).difference(envelopes)
    reserve = site.difference(unary_union([envelopes, links]))
    assert abs(reserve.area + links.area + sum(g.area for g in zr.values()) - site.area) < 0.001
    assert reserve.covers(box(-300, -250, -252, 250)) and reserve.covers(box(-300, 220, 300, 250))
    with (DOCS / "EC-P01-Routes.csv").open() as fp:
        old = {x["id"]: float(x["centerline_length_m"]) for x in csv.DictReader(fp)}
    assert (
        old["P01"] == 28
        and old["P03"] == 4
        and old["P13"] == 48
        and abs(old["P02"] - 36 * math.pi) < 0.001
    )
    journeys = {
        "A1 to E01 via G01, P01, half P02, P03": lines["T1"].length
        + old["P01"]
        + 18 * math.pi
        + old["P03"],
        "V1 to E08 via J1 and P13": lines["R1"].length + lines["J1"].length + old["P13"],
        "A1 freight to E08 via S3, S4, J1 and P13": sum(lines[k].length for k in ["S3", "S4", "J1"])
        + old["P13"],
    }
    climate = dict(
        source="https://www.ipaam.am.gov.br/wp-content/uploads/2024/03/EIA-MANAUS-III-site.pdf#page=157",
        table="Quadro 50, Manaus 1991-2020, January to December. Regional context only.",
        rain_mm=[305.6, 296.8, 320.9, 331, 233.3, 117.2, 67.1, 56.1, 79, 113.9, 188, 253.5],
        mean_temp_c=[26.6, 26.6, 26.6, 26.7, 27, 27.3, 27.5, 28.2, 28.6, 28.5, 28, 27.2],
        relative_humidity_percent=[
            84.8,
            85.1,
            85.8,
            85.6,
            84.4,
            80.8,
            77.4,
            74.6,
            74.6,
            76.1,
            79.3,
            83,
        ],
        mean_wind_m_s=[0.9, 0.9, 0.9, 0.8, 0.8, 0.9, 0.9, 1, 1, 1, 1, 0.9],
    )
    data = dict(
        issue="MP-X01",
        date="2026-12-15",
        status="Fictional concept. No survey, operational aviation design or construction approval.",
        source=dict(revision="P01 correction 1", sha256=hashlib.sha256(SRC.read_bytes()).hexdigest()),
        frame=dict(
            name="EC-LOCAL",
            unit="m",
            origin="O / J10",
            axes=["east", "north", "up"],
            display=["X", "Z", "-Y"],
            rect_order=["west", "south", "east", "north"],
            route_z_m=0,
            extent_xy=bounds,
            fictional_reference=dict(
                latitude_deg=-2.6,
                longitude_deg=-60.55,
                nominal_elevation_m=85,
                project_north_clockwise_from_true_deg=0,
                timezone="America/Manaus",
                use="Sky and clock only. No survey tie.",
            ),
        ),
        controls={k: controls[k] for k in ("O", "G01", "G02", "G03", "G04")},
        design_population=dict(residents=34, visitors=12, beds_per_home=2),
        zones=zones,
        footprints=pads,
        paths=paths,
        journeys_m={k: round(v, 3) for k, v in journeys.items()},
        budget_m2=dict(
            gross=site.area,
            zones=envelopes.area,
            external_routes=round(links.area, 3),
            forest_hold=round(reserve.area, 3),
        ),
        regional_climate=climate,
    )
    (OUT / "EC-MP-X01.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(data["budget_m2"], data["journeys_m"])

    # An overlay only. Reference EC-P01-Site.dxf separately at the same origin.
    doc = ezdxf.new("R2010", units=6)
    ms = doc.modelspace()
    for tag, col in [("LIMIT", 7), ("ZONE", 3), ("PAD", 8), ("LINK", 2), ("LABEL", 7), ("CONTROL", 1)]:
        doc.layers.add("X-" + tag, color=col)

    def outline(coords, layer):
        ms.add_lwpolyline(coords, close=True, dxfattribs={"layer": "X-" + layer})

    def label(s, xy, h):
        ms.add_text(s, height=h, dxfattribs={"layer": "X-LABEL"}).set_placement(xy)

    outline(site.exterior.coords[:-1], "LIMIT")
    for k, g in zr.items():
        outline(g.exterior.coords[:-1], "ZONE")
        label(k + "  " + zones[k]["name"], (g.bounds[0] + 1, g.bounds[3] + 1), 2.5)
    for k, g in pr.items():
        outline(g.exterior.coords[:-1], "PAD")
        label(k, (g.centroid.x - 2, g.centroid.y - 0.6), 1.4)
    for k, v in paths.items():
        ms.add_lwpolyline(v["xy"], dxfattribs={"layer": "X-LINK", "const_width": v["width_m"]})
    for k in ["O", "G01", "G04"]:
        ms.add_circle(controls[k], 1, dxfattribs={"layer": "X-CONTROL"})
        label(k, (controls[k][0] + 4, controls[k][1]), 2)
    doc.saveas(OUT / "EC-MP-X01.dxf")
    check = ezdxf.readfile(OUT / "EC-MP-X01.dxf")
    assert check.units == 6 and not check.audit().has_errors
    with (OUT / "EC-MP-X01-Register.csv").open("w", newline="") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(
            [
                "id",
                "name",
                "type",
                "zone_or_access",
                "west",
                "south",
                "east",
                "north",
                "width_m",
                "depth_m",
                "length_m",
                "area_m2",
                "centerline_xy_m",
            ]
        )
        for kind, src in [("zone", zones), ("footprint", pads)]:
            for k, v in src.items():
                a, b, c, d = v["rect"]
                out.writerow(
                    [
                        k,
                        v["name"],
                        kind,
                        v.get("zone", ""),
                        a,
                        b,
                        c,
                        d,
                        c - a,
                        d - b,
                        "",
                        (c - a) * (d - b),
                        "",
                    ]
                )
        for k, p in paths.items():
            out.writerow(
                [
                    k,
                    p["name"],
                    "route",
                    p["access"],
                    "",
                    "",
                    "",
                    "",
                    p["width_m"],
                    "",
                    p["length_m"],
                    "",
                    json.dumps(p["xy"]),
                ]
            )

    # Paper layout in mm from bottom left. All plan transforms are uniform.
    for name, font in [
        ("sans", "Sans-Regular"),
        ("bold", "Sans-Bold"),
        ("serif", "Serif-Regular"),
        ("mono", "Mono-Regular"),
    ]:
        pdfmetrics.registerFont(
            TTFont(name, str(ROOT / "scripts/master-plan/fonts" / f"Liberation{font}.ttf"))
        )
    paper = "#FBFAF5"
    ink = "#123F36"
    quiet = "#4B655C"
    grid = "#A4BEB0"
    gold = "#B45321"
    white = "#FFFFFF"
    forest = "#DCEADD"
    water = "#166B90"
    rust = "#974431"
    teal = "#007561"
    c = canvas.Canvas(str(OUT / "EC-MP-X01.pdf"), pagesize=landscape(A3), invariant=True)
    c.setTitle("Eco Campus  /  Expanded master plan  /  MP-X01")
    c.setAuthor("Aesir Codeworks")

    def pen(fill=None, stroke=None, w=0.2, dash=()):
        if fill:
            c.setFillColor(HexColor(fill))
        if stroke:
            c.setStrokeColor(HexColor(stroke))
        c.setLineWidth(w * mm)
        c.setDash([x * mm for x in dash])

    def rect(x, y, w, h, f=None, s=None, l=0.2):
        pen(f, s, l)
        c.rect(x * mm, y * mm, w * mm, h * mm, fill=int(bool(f)), stroke=int(bool(s)))

    def circ(x, y, r, f, s=None, l=0.2):
        pen(f, s, l)
        c.circle(x * mm, y * mm, r * mm, fill=int(bool(f)), stroke=int(bool(s)))

    def poly(coords, col, w=0.2, dash=(), fill=None):
        pen(fill, col, w, dash)
        p = c.beginPath()
        for j, (x, y) in enumerate(coords):
            (p.lineTo if j else p.moveTo)(x * mm, y * mm)
        if fill:
            p.close()
        c.drawPath(p, fill=int(bool(fill)), stroke=int(bool(col)))

    def line(x, y, X, Y, col=grid, w=0.2, dash=()):
        poly([(x, y), (X, Y)], col, w, dash)

    def txt(x, y, s, size=10, font="sans", col=ink, align="l", limit=0):
        width = pdfmetrics.stringWidth(s, font, size) / mm
        if limit and width > limit:
            raise ValueError((s, width, limit))
        pen(col)
        c.setFont(font, size)
        {"l": c.drawString, "c": c.drawCentredString, "r": c.drawRightString}[align](x * mm, y * mm, s)

    def blurb(x, y, lines, size=10, gap=5, w=122):
        for i, t in enumerate(lines):
            txt(x, y - i * gap, t, size, "sans", quiet, limit=w)

    def page(i, title, subtitle):
        rect(0, 0, 420, 297, paper)
        txt(16, 282, "AESIR  /  CONTINUUM      +      ECO CAMPUS      /      AMAZONAS", 9, "mono", teal)
        txt(16, 267, title, 28, "serif")
        txt(404, 280, "MP-X01    /    0" + str(i) + "    OF    03", 10, "mono", ink, "r")
        txt(404, 268, subtitle, 10, "bold", quiet, "r")
        line(16, 261, 404, 261, ink, 0.4)
        line(16, 17, 404, 17, ink, 0.3)
        txt(
            16,
            10,
            "15 DEC 2026     /     CONCEPT STUDY     /     FICTIONAL SITE     /     NO SURVEY OR TECHNICAL APPROVAL",
            8,
            "mono",
            quiet,
        )
        txt(404, 10, "A3    /    PRINT AT 100%    /    METRES", 8, "mono", quiet, "r")

    def bar(x, y, length, s):
        for i in range(4):
            rect(
                x + i * length * s / 4, y, length * s / 4, 1.6, ink if i % 2 == 0 else white, ink, 0.15
            )
        for i in [0, 2, 4]:
            txt(
                x + i * length * s / 4,
                y - 4,
                str(int(i * length / 4)) + (" m" if i == 4 else ""),
                8,
                "mono",
                ink,
                "c",
            )

    def tag(x, y, t, color=ink, size=8):
        tw = pdfmetrics.stringWidth(t, "bold", size) / mm
        rect(x - tw / 2 - 1.6, y - 2.5, tw + 3.2, 5, color)
        txt(x, y - 1, t, size, "bold", white, "c")

    def north(x, y):
        poly([(x - 2.1, y), (x, y + 10), (x + 2.1, y), (x, y + 2)], ink, 0.2, fill=ink)
        txt(x, y + 12, "N", 9, "bold", ink, "c")

    zone_fill = dict(
        C="#F9FAF5",
        A="#F6E2D2",
        B="#D7EBF0",
        V="#F5EBCD",
        F="#EBF0CC",
        S="#F3DAD1",
        E="#F7ECC3",
        W="#D4E9EE",
    )
    colors = {
        "Public": gold,
        "Resident": teal,
        "Private": teal,
        "Service": rust,
        "Shared": ink,
        "Hosted": water,
    }

    def plan(ox, oy, s, clipbox, labels=False):
        def pt(x, y):
            return ox + x * s, oy + y * s

        x0, y0, x1, y1 = clipbox
        left, bot = pt(x0, y0)
        c.saveState()
        clip = c.beginPath()
        clip.rect(left * mm, bot * mm, (x1 - x0) * s * mm, (y1 - y0) * s * mm)
        c.clipPath(clip, stroke=0)
        rect(left, bot, (x1 - x0) * s, (y1 - y0) * s, forest)
        rng = random.Random(13)
        for _ in range(1500 if s < 0.5 else 450):
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            r = rng.uniform(1.6, 5.5)
            if reserve.contains(Point(x, y).buffer(r)):
                circ(*pt(x, y), s * r, rng.choice(["#D0E2D1", "#C5DDCB", "#D5E6D6"]), "#BFD7C6", 0.1)
        for x in range(-300, 301, 50):
            line(*pt(x, -250), *pt(x, 250), grid, 0.12, (1, 1))
        for y in range(-250, 251, 50):
            line(*pt(-300, y), *pt(300, y), grid, 0.12, (1, 1))
        for k, (a, b, d, e) in ((k, v["rect"]) for k, v in zones.items()):
            rect(
                *pt(a, b),
                (d - a) * s,
                (e - b) * s,
                zone_fill[k],
                ink if k == "C" else quiet,
                0.45 if k == "C" else 0.18,
            )
        circ(*pt(0, -10), 70 * s, "#EDF3EC", teal, 0.36)
        for ring in base["paving_xy_rings"]:
            poly(
                [pt(*p) for p in ring],
                None,
                fill="#B4C4B7" if ring is base["paving_xy_rings"][0] else "#EDF3EC",
            )
        for k, g in base["allocations"].items():
            circ(*pt(g["x"], g["y"]), g["radius"] * s, white if k[0] == "B" else "#80BCD0", quiet, 0.23)
        circ(*pt(0, 0), 8 * s, teal, ink, 0.15)
        circ(*pt(0, -44), 6 * s, "#D9E3DE", quiet, 0.15)
        for k, g in pr.items():
            a, b, d, e = g.bounds
            rect(*pt(a, b), (d - a) * s, (e - b) * s, white, quiet, 0.22)
            if k in ("F1", "F2", "E1", "W2", "A2"):
                for x in range(int(a + 4), int(d), 4):
                    line(*pt(x, b + 1), *pt(x, e - 1), grid, 0.14)
            if labels and x0 < g.centroid.x < x1 and y0 < g.centroid.y < y1:
                xx, yy = pt(g.centroid.x, g.centroid.y)
                txt(xx, yy - 1, k, 9, "bold", ink, "c")
        for k, v in paths.items():
            poly([pt(*xy) for xy in v["xy"]], colors[v["access"]], s * v["width_m"])
        poly(
            [pt(0, -90), pt(0, -62)]
            + [
                pt(18 * math.cos(math.radians(a)), -44 + 18 * math.sin(math.radians(a)))
                for a in range(-90, 91, 3)
            ]
            + [pt(0, -22)],
            gold,
            s * 2.8,
        )
        line(*pt(0, 70), *pt(0, 22), ink, s * 4)
        for k, (x, y, z) in controls.items():
            if k in ("G01", "G04"):
                circ(*pt(x, y), 1.55, white, ink, 0.55)
        circ(*pt(0, 82), 1.45, ink)
        c.restoreState()
        rect(left, bot, (x1 - x0) * s, (y1 - y0) * s, None, ink, 0.35)
        return pt

    page(1, "A campus in the forest", "01    /    SITE ALLOCATION     +     MOVEMENT       1 : 2,500")
    pt = plan(145, 141, 0.4, bounds)
    for x in range(-300, 301, 100):
        txt(pt(x, 0)[0], 36, str(x), 8, "mono", quiet, "c")
    for y in range(-200, 201, 100):
        txt(22, pt(0, y)[1] - 1, str(y), 8, "mono", quiet, "r")
    line(25, 247, 265, 247, quiet)
    for x in (25, 265):
        line(x, 243, x, 249, quiet)
    rect(135, 244, 20, 6, paper)
    txt(145, 246, "600 m", 9, "mono", ink, "c")
    line(270, 41, 270, 241, quiet)
    for y in (41, 241):
        line(267, y, 272, y, quiet)
    c.saveState()
    c.translate(270 * mm, 141 * mm)
    c.rotate(90)
    rect(-10, -3, 20, 6, paper)
    txt(0, -1, "500 m", 9, "mono", ink, "c")
    c.restoreState()
    for x, y, t in [
        (-158, 218, "V   Forest village"),
        (60, 214, "F   Food"),
        (174, 214, "E   Energy"),
        (172, 37, "S   Receiving"),
        (170, -90, "W   Water"),
        (-118, -173, "B   Field station"),
        (0, -240, "A   VTOL arrival"),
        (-166, 20, "C   P01   /   2.88 ha"),
    ]:
        tag(*pt(x, y), t)
    line(*pt(-125, 20), *pt(-90, 20), ink, 0.35)
    for x, y, t in [(28, -102, "G01"), (-29, 59, "G04"), (-42, 30, "B01"), (47, -66, "D01")]:
        txt(*pt(x, y), t, 8, "bold", ink, "c")
    line(*pt(-32, 26), *pt(-15, 14), quiet, 0.2)
    north(252, 218)
    bar(25, 28, 100, 0.4)
    txt(
        78, 26, "EC-LOCAL    /    50 m grid    /    tree at (0, 0)    /    +Y north", 8.5, "mono", quiet
    )
    txt(279, 247, "30 hectares", 22, "serif")
    blurb(
        279,
        239,
        [
            "The dome stays on the P01 grid. Visitors arrive from the south,",
            "residents walk from the northwest and freight follows the east edge.",
        ],
    )
    line(279, 227, 404, 227)
    txt(279, 220, "LAND ALLOCATION", 9, "bold")
    txt(382, 220, "W × D  /  m", 8, "mono", quiet, "r")
    txt(403, 220, "ha", 8, "mono", quiet, "r")
    for i, k in enumerate("CABVFSEW"):
        a, b, d, e = zones[k]["rect"]
        yy = 211 - i * 8
        rect(279, yy - 2, 7, 5, zone_fill[k], grid, 0.15)
        txt(282.5, yy - 0.5, k, 8, "bold", ink, "c")
        txt(289, yy, zones[k]["name"], 10)
        txt(382, yy, f"{int(d-a)} × {int(e-b)}", 9, "mono", quiet, "r")
        txt(403, yy, f"{zones[k]['area_m2']/1e4:.4f}", 9, "mono", ink, "r")
    for i, (t, a) in enumerate([("Routes outside zones", links.area), ("Forest hold", reserve.area)]):
        txt(279, 147 - i * 8, t, 10, "bold")
        txt(403, 147 - i * 8, f"{a/1e4:.4f}", 9, "mono", ink, "r")
    line(279, 134, 404, 134)
    txt(279, 126, "ROUTE KEY", 9, "bold")
    for i, (k, name) in enumerate(
        [
            ("Public", "Visitor walk  /  4 m"),
            ("Hosted", "Hosted links  /  2 to 4 m, field visit 2.4 m"),
            ("Resident", "Resident walk  /  3 m, private links 2 to 3 m"),
            ("Service", "Freight spine  /  5 m, branches 2 to 4 m"),
            ("Shared", "Managed approach  /  5 m, shared from junction to E08"),
        ]
    ):
        y = 117 - i * 8
        line(279, y + 1, 289, y + 1, colors[k], 1.5)
        txt(293, y, name, 10)
    rect(279, 25, 125, 49, "#EAF1EA")
    txt(284, 65, f"{reserve.area/site.area:.1%} set aside", 17, "serif")
    blurb(
        284,
        57,
        [
            "Green outside the zones and routes is held from development.",
            "The boundary is a study window. Tree symbols show intent only.",
            "Keep the west 48 m and north 30 m continuous. Verify habitat,",
            "terrain, watercourses and the aircraft interface before clearing.",
            "The plan makes no claim about measured forest cover.",
        ],
        9.5,
        5.8,
        116,
    )
    c.showPage()
    page(2, "Home, work and arrival", "02    /    VILLAGE     +     SOUTH TERMINAL       1 : 1,250")
    pt = plan(216, 86.4, 0.8, [-250, 67, 30, 212], True)
    for x, y, t in [(-228, 196, "V"), (-27, 155, "R1"), (-80, 186, "R2"), (13, 82, "J1")]:
        tag(*pt(x, y), t, teal if t.startswith("R") else ink)
    for j, y in enumerate((110, 142, 174)):
        txt(*pt(-226, y - 1.3), "L" + str(j + 1), 9, "bold", teal, "c")
    txt(*pt(-32, 124), "Covered walk", 9, "bold", ink, "c")
    txt(*pt(-20, 74), "G04", 9, "bold", ink, "c")
    bar(27, 148, 40, 0.8)
    north(229, 226)
    pt = plan(156, 207, 0.8, [-175, -231, 105, -86], True)
    tag(*pt(-155, -95), "B   Rain field station")
    tag(*pt(24, -119), "T1   Canopy walk", gold)
    tag(*pt(-58, -120), "T2   Hosted visit", water)
    tag(*pt(71, -190), "S3   Freight", rust)
    txt(*pt(12, -95), "G01", 9, "bold")
    circ(*pt(-23, -131), 1.7, white, water, 0.55)
    txt(*pt(-17, -136), "Rain gauge", 9, "bold", water)
    txt(*pt(0, -220), "Aircraft handoff only", 9, "bold", ink, "c")
    bar(27, 31, 40, 0.8)
    north(229, 108)
    txt(252, 246, "The walk home", 21, "serif")
    txt(252, 237, "V   /   17 HOMES     +     34 BEDS     +     TWO SHARED BUILDINGS", 9, "mono", teal)
    blurb(
        252,
        227,
        [
            "Each 12 × 10 m home reserves two individual bedrooms. The three rows",
            "contain six, five and six homes. A 2 m front path connects every door",
            "to a 2.4 m lane. All three lanes meet the private spine R2.",
            "V1 reserves 18 × 18 m for meals, cooking and a common room. V2 sets",
            "aside 40 × 12 m for care and laundry. Study elevated floors after survey.",
        ],
        10.5,
        5.7,
        151,
    )
    line(252, 195, 404, 195)
    txt(252, 185, "A shift change at the north gate", 14, "serif")
    blurb(
        252,
        176,
        [
            "Walk from V1 along R1 to the junction at (0, 82). Freight joins from the",
            "east. Reserve the final 12 m to G04 and 48 m inside P01 for managed",
            "access. Sequence deliveries away from shift changes. Check a separate",
            "pedestrian path if simultaneous use is necessary.",
        ],
        10.5,
        5.7,
        151,
    )
    line(252, 138, 404, 138, ink, 0.35)
    txt(252, 125, "A first encounter with rain", 21, "serif")
    txt(252, 116, "A   /   ARRIVAL PAVILION     +     B   /   HOSTED FIELD STUDY", 9, "mono", gold)
    blurb(
        252,
        106,
        [
            "A1 reserves 56 × 20 m for a dry welcome, waiting space for 12 visitors,",
            "a return desk and an east freight handoff. The aircraft belongs to a",
            "separate project. A2 marks a space to study the interface. It sets no",
            "landing dimensions, clearances, approach path or operating capacity.",
        ],
        10.5,
        5.7,
        151,
    )
    line(252, 79, 404, 79)
    txt(252, 69, "A choice at the gauge", 14, "serif")
    blurb(
        252,
        60,
        [
            "At (-23, -131), compare the gauge with a past storm. Continue under",
            "cover toward the dome or join a host for the 73 m spur to B1. Return",
            "the same way. B2 reserves space for instruments. The detour adds",
            "146 m to the walk. Offer the same data in the pavilion or at B01 L00.",
        ],
        10.5,
        5.7,
        151,
    )
    txt(
        252,
        26,
        "Both plans face north. The break between plans omits the central campus.",
        9,
        "bold",
        quiet,
    )
    c.showPage()

    page(
        3,
        "Shared thresholds and climate",
        "03    /    EXISTING CORE       1 : 1,000      +      REGIONAL DESIGN BASIS",
    )
    pt = plan(118, 142, 1, [-102, -114, 102, 110])
    for k, g in base["allocations"].items():
        if k.startswith("B") and k != "B01":
            txt(*pt(g["x"], g["y"] - 1), k, 8, "bold", ink, "c")
    for x, y, t in [(-48, 88, "R1"), (53, 101, "S4"), (25, -101, "T1")]:
        tag(*pt(x, y), t, colors[paths[t]["access"]])
    for x, y, t, offset in [
        (0, 82, "Junction    Y +82", 18),
        (0, 70, "G04    +70", -33),
        (0, 60, "G03    +60", 18),
        (0, 22, "E08    +22", -35),
        (0, 0, "O  /  B01", -18),
        (0, -22, "E01    -22", -41),
        (0, -80, "G02    -80", 16),
        (0, -90, "G01    -90", -33),
    ]:
        xx, yy = pt(x, y)
        if t.startswith("O"):
            txt(xx, yy + 11, t, 8.5, "bold", ink, "c")
            continue
        if t.startswith("E0") or t.startswith("G0"):
            circ(xx, yy, 1.35, white, ink, 0.42)
        delta = 1 if offset > 0 else -1
        dy = {"G01": -5, "G02": 14, "G04": 5, "E01": 6}.get(t[:3], 0)
        poly([(xx + 2 * delta, yy), (xx + delta * 8, yy + dy), (xx + offset, yy + dy)], ink, 0.22)
        yy += dy
        txt(xx + offset + delta * 1.5, yy - 1, t, 8.5, "bold", ink, "l" if delta == 1 else "r")
    txt(*pt(-63, -67), "D01    Ø 140 m", 9, "bold", teal, "c")
    line(*pt(14, -56), *pt(56, -58), gold, 0.3)
    rect(*pt(57, -61), 32, 6, paper)
    txt(*pt(73, -59), "Half loop    56.55 m", 9, "bold", gold, "c")
    north(204, 189)
    bar(62, 38, 40, 1)
    txt(
        16,
        22,
        "Tree origin J10   /   +X east, +Y north, +Z up   /   D01 centre (0, -10)   /   B06 floor Z -1.50 m",
        9,
        "mono",
        quiet,
    )
    txt(232, 246, "Three journeys", 20, "serif")
    for i, (a, b, v, col) in enumerate(
        zip(
            ["Visitor   /   A1 to E01", "Resident   /   V1 to E08", "Freight   /   A1 to E08"],
            ["T1, G01, P01, half of P02, then P03", "R1, J1, G04 and P13", "S3, S4, J1, G04 and P13"],
            journeys.values(),
            [gold, teal, rust],
        )
    ):
        yy = 235 - i * 16
        txt(232, yy, a, 11, "bold", col)
        txt(404, yy, f"{v:,.1f} m", 11, "mono", col, "r")
        txt(232, yy - 5.2, b, 9.5, "sans", quiet)
        line(232, yy - 9, 404, yy - 9)
    blurb(
        232,
        187,
        [
            "The optional P04 spur ends at the forum rim. Return to the loop to reach E01.",
            "The orange line uses the east half. Both sides avoid the 1.5 m drop. Distances",
            "follow plan centrelines. Levels, thresholds and accessible use need field checks.",
        ],
        10.3,
        5.4,
        170,
    )
    line(232, 169, 404, 169, ink, 0.3)
    txt(232, 158, "A Manaus climate reference", 18, "serif")
    txt(
        232,
        150,
        "MONTHLY RAIN    /    mm      +      MEAN TEMPERATURE    /    °C      +      RELATIVE HUMIDITY    /    %",
        8,
        "mono",
        teal,
    )
    for i in range(12):
        x = 260 + i * 12.4
        a = climate["rain_mm"][i]
        y = 111 + a * 0.09
        rect(x - 4.2, 111, 8.4, y - 111, water if i in (3, 7) else "#8ABBC3")
        txt(x, y + 1.5, str(round(a)), 8, "mono", ink, "c")
        for j, v in enumerate(
            [
                "J F M A M J J A S O N D".split()[i],
                f"{climate['mean_temp_c'][i]:.1f}",
                f"{climate['relative_humidity_percent'][i]:.1f}",
            ]
        ):
            txt(x, 106 - 6 * j, v, 8, "mono", quiet if j else ink, "c")
    for i, t in enumerate(["Month", "°C", "RH %"]):
        txt(232, 106 - i * 6, t, 8, "mono")
    txt(
        232,
        87,
        "Regional monthly normals, 1991-2020. Manaus III study, table 50 (INMET).",
        8.5,
        "sans",
        quiet,
    )
    c.linkURL(climate["source"], (232 * mm, 85 * mm, 393 * mm, 91 * mm), relative=0, thickness=0)
    rect(232, 26, 172, 54, "#EAF1EA")
    txt(237, 71, "Fictional reference   /   2.60° S, 60.55° W   /   nominal 85 m", 12, "bold")
    blurb(
        237,
        63,
        [
            "Align +Y with true north for this study. Use America/Manaus for the clock. Keep the",
            "P03.11 baseline at 23.5° S. Test humid April and drier August with hourly records.",
            "Check canopy wind and solar exposure before selecting the dome openings.",
            "The two 100 mm stress storms left 67.62 m³ uncontained. W2 reserves a study area.",
            "No discharge destination, storm capacity or off-grid performance is established.",
        ],
        10,
        6.1,
        161,
    )
    c.showPage()
    c.save()

    pdf_path = OUT / "EC-MP-X01.pdf"
    pages = PdfReader(pdf_path).pages
    assert len(pages) == 3
    for i, page_item in enumerate(pages, 1):
        assert f"0{i}    OF    03" in page_item.extract_text()
        assert abs(float(page_item.mediabox.width) / mm - 420) < 0.01
        assert abs(float(page_item.mediabox.height) / mm - 297) < 0.01
    with pdfium.PdfDocument(pdf_path) as result:
        result[0].render(scale=120 / 72).to_pil().save(OUT / "EC-MP-X01.png", dpi=(120, 120))
    print(
        f"Verified {len(zones)} zones, {len(pr)} footprints, {len(paths)} routes, {len(pages)} A3 sheets."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out-dir", type=Path, required=True, help="New or empty folder for the concept files"
    )
    build(parser.parse_args().out_dir)
