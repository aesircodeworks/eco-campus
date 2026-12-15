"""Draw the three A2 sheets. Layout coordinates are millimetres from the upper left."""

import itertools
import random
from hashlib import sha256
from math import atan2, cos, degrees, hypot, pi, sin, sqrt
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph
from shapely import prepare
from shapely.geometry import Point
from shapely.ops import unary_union

from model import Plan, polar


def fr(num):
    return f"{num:+.2f}" if num else "0.00"


def fs(num):
    return f"{num:g}"


def signed(num):
    return f"{num:+g}" if num else "0"


dark = "#103D36"
ink = "#113A34"
teal = "#0E715F"
mint = "#E7F1E7"
grey = "#476760"
slate = "#496765"
paper = "#FDFDF8"
thin = "#B9CCC1"
amber = "#A65126"
sand = "#F5E4C5"
water = "#62B9C5"
sea = "#176E85"
white = "#FFFFFF"
FONTS = {
    "Text": (
        "LiberationSans-Regular.ttf",
        "76d04c18ea243f426b7de1f3ad208e927008f961dc5945e5aad352d0dfde8ee8",
    ),
    "Bold": (
        "LiberationSans-Bold.ttf",
        "788abee4c806d660e8aee46689dd8540cd4bb98da03dcc9d171ce3efd99a9173",
    ),
    "Display": (
        "LiberationSerif-Regular.ttf",
        "058ea80864aef09a23f45cbec2bb5400bc3dfbdea01c3f10538a21fcb497fb74",
    ),
    "Mono": (
        "LiberationMono-Regular.ttf",
        "f2b83c763e8afd21709333370bed4774337fae82267937e2b5aea7e2fbd922c1",
    ),
}


def load_fonts():
    for name, (file, expected) in FONTS.items():
        path = Path(__file__).resolve().parent / "fonts" / file
        if not path.is_file() or sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Missing or changed bundled font {path}")
        pdfmetrics.registerFont(TTFont(name, str(path)))
    pdfmetrics.registerFontFamily("Text", normal="Text", bold="Bold")


def export_pdf(plan: Plan, out: Path):
    load_fonts()
    pdf = Canvas(
        str(out / "EC-P01-Master-Plan.pdf"),
        pagesize=(594 * mm, 420 * mm),
        # Keep the stream independent of the platform zlib build.
        pageCompression=0,
        invariant=1,
        initialFontName="Text",
    )
    pdf.setTitle("Eco Campus   /   Master site plan   /   EC-LOCAL   /   P01   /   Correction 1")
    pdf.setAuthor("Eco Campus     |     Concept design")
    site = plan.site
    dome = plan.dome
    raw = plan.raw
    thresholds = plan.thresholds
    items = plan.items
    rootR = plan.rootR
    ref = plan.ref
    controls = {row[0]: row for row in ref}
    routes = plan.routes
    plates = plan.plates
    areas = plan.areas
    gridX = plan.gridX
    gridY = plan.gridY
    disp_grid = plan.disp_grid
    shell = plan.shell
    segs = plan.segs
    projection = plan.projection
    pave = plan.pave
    circles = plan.circles
    foot = plan.foot
    D = plan.D
    crownBaseZ = plan.crownBaseZ
    crownZ = plan.crownZ
    crownR = plan.crownR

    west, south, east, north_limit = site.bounds
    dx, dy, dr, dh = D
    forum = items["B06"]
    fy, frim, fbase, ffloor = forum["y"], forum["radius"], forum["base_z"], plan.forum_radius

    def width(key):
        return fs(routes[key]["width"])

    def k(v):
        return colors.HexColor(v)

    def style(f=None, s=None, w=0.25, dash=None):
        if f:
            pdf.setFillColor(k(f))
        if s:
            pdf.setStrokeColor(k(s))
            pdf.setLineWidth(w)
        pdf.setDash(dash or [])

    def box2(x, y, w, h, f=None, s=None, lw=0.2, d=None):
        style(f, s, lw, d)
        pdf.rect(x, 420 - y - h, w, h, stroke=bool(s), fill=bool(f))

    def oval(x, y, rx, ry, f=None, s=None, lw=0.2, d=None):
        style(f, s, lw, d)
        pdf.ellipse(x - rx, 420 - y - ry, x + rx, 420 - y + ry, stroke=bool(s), fill=bool(f))

    def ci(x, y, r, f=None, s=None, lw=0.2, d=None):
        oval(x, y, r, r, f, s, lw, d)

    def line2(x, y, x1, y1, col=thin, w=0.23, d=None):
        style(None, col, w, d)
        pdf.line(x, 420 - y, x1, 420 - y1)

    def poly(path, f=None, s=None, w=0.24, d=None, closed=True):
        style(f, s, w, d)
        p = pdf.beginPath()
        for u, (x, y) in enumerate(path):
            if not u:
                p.moveTo(x, 420 - y)
            else:
                p.lineTo(x, 420 - y)
        if closed:
            p.close()
        pdf.drawPath(p, stroke=bool(s), fill=bool(f))

    def text(x, y, v, size=3.2, font="Text", col=ink, align="l", angle=0, track=0):
        v = str(v)
        wd = pdfmetrics.stringWidth(v, font, size) + (len(v) - 1) * track
        shift = 0 if align == "l" else -wd if align == "r" else -0.5 * wd
        if not angle and (x + shift < 0 or x + shift + wd > 594):
            raise ValueError(f"Text outside sheet: {v}")
        pdf.saveState()
        pdf.translate(x, 420 - y)
        if angle:
            pdf.rotate(angle)
        style(col)
        t = pdf.beginText(shift, 0)
        t.setFont(font, size)
        t.setCharSpace(track)
        t.textOut(v)
        t.setCharSpace(0)
        pdf.drawText(t)
        pdf.restoreState()
        return wd

    def label(x, y, v, col=teal, size=2.75, align="l"):
        return text(x, y, v.upper(), size, "Bold", col, align, track=0.38)

    def para(x, y, v, width=158, size=3.43, h=4.85, col=ink):
        o = Paragraph(
            v,
            ParagraphStyle(
                "b",
                fontName="Text",
                fontSize=size,
                leading=h,
                spaceAfter=0,
                spaceBefore=0,
                textColor=k(col),
            ),
        )
        _, hh = o.wrap(width, 400)
        o.drawOn(pdf, x, 420 - y - hh)
        return y + hh

    def header(num, title, subtitle):
        pdf.bookmarkPage("S" + str(num))
        pdf.addOutlineEntry("MP-0" + str(num) + "   " + title, "S" + str(num))
        pdf.scale(mm, mm)
        pdf.setLineJoin(1)
        pdf.setLineCap(1)
        box2(0, 0, 594, 420, paper)
        box2(13, 11, 3.1, 19, teal)
        label(21, 14.1, "ECO CAMPUS     /     MASTER PLAN     +     COORDINATION", teal, 3)
        text(20.5, 28.8, title, 10.9, "Display")
        text(192, 27.1, subtitle, 3.8, "Text", grey)
        label(578, 14, "Concept design    /    P01    /    Correction 1", amber, 3.05, "r")
        text(578, 28.7, "MP-0" + str(num), 8, "Bold", dark, "r")
        line2(13, 36, 581, 36, dark, 0.46)
        line2(13, 405, 581, 405, dark, 0.39)
        label(13, 413.6, "ECO CAMPUS    /    EC-LOCAL", dark, 2.7)
        text(
            117,
            413.5,
            "Proposed geometry only. No site survey, geographic tie or construction approval.",
            3.12,
            "Text",
            amber,
        )
        text(422, 413.5, "A2   /   100%      •      12 DEC 2026      •      P01", 3.12, "Bold", grey)
        text(581, 413.5, "0" + str(num) + "   /   03", 3.12, "Bold", teal, "r")

    def sub(y, v, x=409, right=580):
        line2(x, y - 6, right, y - 6, teal, 0.34)
        label(x, y, v, teal, 3.05)

    def tabhead(y, cells, x=409, ww=171):
        box2(x, y, ww, 9, dark)
        for pos, value, alignment in cells:
            label(pos, y + 5.8, value, white, 2.55, alignment)

    def legend(x, y, col, name, stroke=None):
        box2(x, y - 3.5, 6, 3.6, col, stroke, 0.25)
        text(x + 8.6, y - 0.3, name, 3.1, "Text", grey)

    def scale(x, y, n=2):
        for i in range(5):
            box2(x + i * n * 10, y, n * 10, 2.55, dark if i % 2 == 0 else paper, dark, 0.2)
            text(x + i * n * 10, y - 1.5, str(10 * i), 2.55, "Mono", ink, "c")
        text(x + n * 50, y - 1.5, "50 m", 2.55, "Mono", ink, "c")
        label(x + n * 50 + 10, y + 2.3, "1:500    /    metres", dark, 2.75)

    def north(x, y):
        ci(x, y, 10, paper, dark, 0.25)
        poly([(x, y - 7), (x - 4, y + 6), (x, y + 3)], ink, ink)
        poly([(x, y - 7), (x + 4, y + 6), (x, y + 3)], None, ink, 0.35)
        text(x, y - 12, "N", 3.8, "Bold", ink, "c")
        label(x, y + 15, "PROJECT", dark, 2.12, "c")

    def tick(x, y, col=ink):
        line2(x - 1.25, y + 1.25, x + 1.25, y - 1.25, col, 0.4)

    def dimh(a, b, y, v, ext=None, col=ink, sz=3.1):
        if ext is not None:
            for x in [a, b]:
                line2(x, ext, x, y - 1.6 if y < ext else y + 1.6, col, 0.18)
        line2(a, y, b, y, col, 0.23)
        for x in (a, b):
            tick(x, y, col)
        text((a + b) / 2, y - 1.7, v, sz, "Mono", col, "c")

    def dimv(x, a, b, v, ext=None, col=ink, sz=3.1):
        if ext is not None:
            for y in (a, b):
                line2(ext, y, x - 1.65 if x < ext else x + 1.65, y, col, 0.18)
        line2(x, a, x, b, col, 0.23)
        for y in (a, b):
            tick(x, y, col)
        text(x - 1.55, (a + b) / 2, v, sz, "Mono", col, "c", 90)

    X0, Y0 = 209, 205

    def M(x, y):
        return (X0 + 2 * x, Y0 - 2 * y)

    def geo(g, f=None, s=None, w=0.23, d=None):
        style(f, s, w, d)
        path = pdf.beginPath()
        if g.is_empty:
            return
        for z in getattr(g, "geoms", [g]):
            for r in [z.exterior] + list(z.interiors):
                for i, pt in enumerate(r.coords):
                    a, b = M(*pt)
                    if not i:
                        path.moveTo(a, 420 - b)
                    else:
                        path.lineTo(a, 420 - b)
                path.close()
        pdf.drawPath(path, stroke=bool(s), fill=bool(f), fillMode=0)

    def pin(x, y, txt, tone=teal, rad=4.4, sz=2.75):
        ci(x, y, rad, tone, white, 0.38)
        text(x, y + sz * 0.34, txt, sz, "Bold", white, "c")

    def coord_plus(x, y, r=2, col=amber, lw=0.32):
        line2(x - r, y, x + r, y, col, lw)
        line2(x, y - r, x, y + r, col, lw)

    def plan_base():
        box2(
            *M(west, north_limit),
            2 * (east - west),
            2 * (north_limit - south),
            None,
            ink,
            0.53,
            [4, 1, 1, 1],
        )
        north(369, 89)

    def core_tag():
        ci(209, 205, 4.2, dark, white, 0.36)
        text(209, 206.35, "O", 3.7, "Bold", white, "c")

    def triangle(x, y, rot, color=amber):
        pdf.saveState()
        pdf.translate(x, 420 - y)
        pdf.rotate(rot)
        poly([(0, 420 - 1.2), (-1.6, 420 + 2.2), (1.6, 420 + 2.2)], color, white, 0.3)
        pdf.restoreState()

    def rim_entry():
        for eid, (bid, pid, x, y) in thresholds.items():
            it = items[bid]
            a, b = M(x, y)
            triangle(a, b, degrees(atan2(it["y"] - y, it["x"] - x)) - 90)
            if eid == "E08":
                onwhite(a + 9, b - 1.35, eid, 2.85, "Bold", amber)

    def landscape():
        # Seeded canopy symbols for graphic texture only, outside the reserved footprints.
        rng = random.Random(37)
        keep = unary_union([*circles.values(), pave, projection]).buffer(0.95)
        prepare(keep)
        colorset = ["#CFDEC0", "#ADCDA8", "#B7D5AD", "#DCE6C6", "#A0C6A6", "#ABCBA1", "#93B9A0"]
        for b in range(146):
            u, v = rng.uniform(-83, 83), rng.uniform(-84, 64)
            for _ in range(6):
                x, y = u + rng.gauss(0, 4), v + rng.gauss(0, 3.5)
                r = rng.uniform(0.8, 3.3)
                if abs(x) + r > 89 or abs(y + 10) + r > 79:
                    continue
                if abs(hypot(x, y + 10) - 70) < r + 0.2:
                    continue
                if keep.intersects(Point(x, y).buffer(r, quad_segs=4)):
                    continue
                a, b = M(x, y)
                c1 = (
                    rng.choice(colorset)
                    if hypot(x, y + 10) < 70
                    else rng.choice(["#DDE8D4", "#D5E3CD", "#E3E9D3"])
                )
                ci(a + 0.65, b + 0.8, 2 * r, "#C8DAC3" if hypot(x, y + 10) < 70 else "#DFE7D8")
                ci(a, b, 2 * r, c1, "#759D81" if hypot(x, y + 10) < 70 else "#ABC0A7", 0.12)
                if r > 1.5:
                    ci(a - 0.3, b - 0.5, 1.55 * r, None, "#F4F5DE", 0.14)
                    for j in range(4):
                        ang = rng.uniform(0, 360)
                        line2(a, b, *polar(a, b, r * 1.59, ang), "#789E80", 0.105)
                ci(a, b, 0.27, "#74947C")

    def radial(a, b, r1, r2, count, co, w=0.19, phase=0):
        for i in range(count):
            ang = i * 360 / count + phase
            line2(*polar(a, b, r1, ang), *polar(a, b, r2, ang), co, w)

    def building(id, x, y, r):
        a, b = M(x, y)
        r *= 2
        ci(a + 0.82, b + 1.35, r, "#93B5A0")
        if id == "B06":
            ci(a, b, r, "#ECDFBF", ink, 0.4)
            for i in range(6):
                ci(a, b, 23 - i * 2, None, "#A27642", 0.27)
            radial(a, b, 12, 24, 12, "#AE8C62", 0.38, 15)
            ci(a, b, 12, paper, ink, 0.32)
            ci(a, b, 9.6, None, "#CCDFD7", 0.3)
        elif id == "B07":
            ci(a, b, r, "#DFECEA", dark, 0.4)
            for fac in [0.34, 0.66, 1]:
                pts = [polar(a, b, r * fac, j * 30) for j in range(12)]
                poly(pts, None, "#619992", 0.28)
            radial(a, b, 0, r, 12, "#619992", 0.28)
            for j in range(12):
                line2(*polar(a, b, r * 0.66, j * 30), *polar(a, b, r, (j + 1) * 30), "#619992", 0.23)
            ci(a, b, 10.3, paper, grey, 0.25)
        elif id == "B05":
            ci(a, b, r, "#F5E2BB", dark, 0.38)
            ci(a, b, r - 3, paper, amber, 0.26)
            radial(a, b, r - 3, r, 24, "#98794D")
            oval(a, b, 12, 7, "#F3F4DD", grey, 0.28)
        else:
            ci(a, b, r, paper, ink, 0.5)
            ci(a, b, r - 1.45, "#BCD8D3", teal, 0.25)
            ci(a, b, r - 4.8, paper, teal, 0.3)
            radial(a, b, r - 4.8, r - 1.5, 56 if id == "B01" else 28, "#468D81", 0.22)
            if id == "B01":
                ci(a, b, r - 9, None, "#94B6A6", 0.3)
                radial(a, b, 22, r - 9, 12, "#9DB3A1", 0.23, 15)
                ci(a, b, 22, "#D4E6CE", teal, 0.3)
                radial(a, b, 16, 22, 24, "#80AD8C")
                ci(a, b, 16, "#B2CF90", teal, 0.36)
                rng = random.Random(44)
                for j in range(50):
                    cx, cy = polar(a, b, rng.random() * 10.9, j * 137)
                    ci(
                        cx,
                        cy,
                        rng.uniform(2, 5.1),
                        rng.choice(["#70AC71", "#699D69", "#528D68", "#7BB46C", "#A4C46D"]),
                        "#4D885E",
                        0.14,
                    )
            else:
                radial(a, b, r - 7, r - 4.8, 8, "#90B9AE", 0.3, 22.5)
                ci(a, b, r - 7, None, "#9DC3BB", 0.2)

    def onwhite(x, y, v, sz=3.0, font="Bold", color=ink, pad=1.2):
        wd = pdfmetrics.stringWidth(v, font, sz)
        box2(x - wd / 2 - pad, y - sz * 0.98, wd + 2 * pad, sz * 1.37, paper)
        text(x, y, v, sz, font, color, "c")

    def plan1():
        header(
            1,
            "Master site plan",
            f"Ground plan    /    {site.area / 10000:.2f} ha study area    /    1:500",
        )
        geo(site, "#F1F4E6")
        ci(*M(dx, dy), 2 * dr, "#DCEAD2")
        ci(*M(dx, dy), 2 * dr - 6, None, "#C2DABD", 6)
        landscape()
        geo(pave, "#FFF6DA", "#B08D56", 0.37)
        for g in segs.values():
            poly([M(*pt) for pt in g.coords], None, "#BA935B", 0.24, [2.1, 1.3], False)
        for key, n, x, y, r, *_ in raw:
            if key[0] == "B":
                building(key, x, y, r)
            else:
                a, b = M(x, y)
                ci(a, b, r * 2, water, sea, 0.34)
                ci(a, b, 5.5, None, white, 0.28)
        geo(projection, None, amber, 0.42, [2, 1.3])
        ci(*M(dx, dy), 2 * dr, None, dark, 0.7)
        ci(*M(dx, dy), 2 * dr - 1.35, None, teal, 0.22)
        for j in range(72):
            if j % 36 != 0:
                ci(*polar(*M(dx, dy), 2 * dr, j * 5 - 90), 0.63, paper, teal, 0.24)
        for key, n, x, y, r, *_ in raw:
            a, b = M(x, y)
            if key[0] == "W":
                box2(a - 3.3, b - 1.65, 6.6, 3.3, water)
                text(a, b + 1, key, 2.7, "Bold", dark, "c")
            elif key == "B01":
                core_tag()
                onwhite(a, b + 28, "B01   Tree building", 3.8)
            elif key == "B06":
                text(a, b - 1, key, 3.9, "Bold", dark, "c")
                text(a, b + 3.1, "Forum", 3.15, "Text", grey, "c")
            else:
                if key == "B07":
                    n = "Dome"
                text(a, b - 1.15, key, 3.9, "Bold", dark, "c")
                text(a, b + 3.5, n, 3.0, "Text", dark, "c")
        rim_entry()
        for gate, rid in [("G03", "P13"), ("G02", "P01")]:
            _, _, x, y, _ = next(row for row in ref if row[0] == gate)
            w = routes[rid]["width"]
            a, b = M(x, y)
            box2(a - w, b - 1.9, 2 * w, 3.8, "#FFF6DA")
            for j in [-1, 1]:
                box2(a + w * j - 0.64, b - 1.65, 1.28, 3.3, dark)
        for texty, title in [(71.35, "SERVICE"), (380.8, "ARRIVAL")]:
            onwhite(209, texty, title, 3.05, "Bold", teal, 1.4)
        # Fractions along each axis chosen for label clearance.
        for key, fraction in [
            ("P13", 0.61),
            ("P05", 0.155),
            ("P06", 0.32),
            ("P07", 0.32),
            ("P02", 0.75),
            ("P01", 0.615),
        ]:
            point = segs[key].interpolate(fraction, normalized=True)
            pin(*M(point.x, point.y), key, amber, 4, 2.52)
        x, y = M(dx, dy)
        coord_plus(x, y, 2.5, amber, 0.4)
        onwhite(x + 7, y + 1.0, "D01", 2.7, "Bold", amber, 0.55)
        plan_base()
        dimh(M(west, 0)[0], M(east, 0)[0], 50, f"{east - west:.2f} m", M(0, north_limit)[1])
        dimv(16, M(0, north_limit)[1], M(0, south)[1], f"{north_limit - south:.2f} m", M(west, 0)[0])
        onwhite(90, 111, f"MAIN DOME   /   Ø{2 * dr:g} m", 3.3, "Bold", teal)
        poly([(114, 109.8), (120, 109.8), (125, 113)], None, teal, 0.3, closed=False)
        ci(125, 113, 1.2, teal)
        scale(29, 398)
        label(388, 399, "Project north    /    Ground at Z 0.00", grey, 2.65, "r")
        sub(50, "01    /    Ground allocations")
        tabhead(
            55,
            [
                (413, "ID", "l"),
                (432, "Destination", "l"),
                (525, "Ø m", "r"),
                (553, "Base Z", "r"),
                (576, "Top Z", "r"),
            ],
        )
        for i, (key, n, x, y, r, z, top, *_) in enumerate(raw):
            yy = 64 + 10 * i
            if i % 2 == 0:
                box2(409, yy, 171, 10, mint)
            text(413, yy + 6.6, key, 3.42, "Bold", teal if key[0] == "B" else sea)
            text(432, yy + 6.6, n, 3.55)
            for xx, num in [(525, fs(2 * r)), (553, fr(z)), (576, fr(top))]:
                text(xx, yy + 6.6, num, 3.35, "Mono", dark, "r")
        para(
            409,
            158,
            f"Diameters describe the ground footprint. The forum base is the sunken floor. Basin levels run from water surface to rim. B01 has a {rootR * 2:g} m central opening.",
            171,
            3.37,
            4.7,
            grey,
        )
        sub(190, "02    /    Paths and symbols")
        legend(409, 199, paper, "Building or deck", ink)
        legend(495, 199, water, "Basin", sea)
        legend(409, 209, "#FFF6DA", "Paving", "#B08D56")
        legend(495, 209, "#CAE0B8", "Landscape reserve", teal)
        line2(409, 217, 415, 217, amber, 0.47, [1.5, 0.95])
        text(417.6, 218.3, "Upper floor limit", 3.1, "Text", grey)
        triangle(498, 217, 0)
        text(503.6, 218.3, "Proposed threshold", 3.1, "Text", grey)
        para(
            409,
            225,
            f"A {width('P01')} m arrival walk meets the {width('P02')} m forum loop. The garden walks connect the loop to the north arc. P03 reaches the tree building from the south at E01. The {width('P13')} m service approach P13 reaches E08 from the north.",
            171,
            3.46,
            4.92,
        )
        sub(258, "03    /    Ground area budget")
        aCols = ["#33756A", sea, "#CC9950", "#ABCA91"]
        x = 409
        for (n, v), col in zip(areas, aCols):
            wd = 171 * v / site.area
            box2(x, 264, wd, 5, col)
            x += wd
        for j, (n, val) in enumerate(areas):
            y = 279 + j * 8.8
            box2(409, y - 3, 3.4, 3.4, aCols[j])
            text(417, y, n, 3.45)
            text(550, y, f"{val:,.1f} m²", 3.4, "Mono", dark, "r")
            text(579, y, f"{val / site.area * 100:.1f}%", 3.4, "Mono", dark, "r")
        line2(409, 310, 580, 310, thin)
        text(409, 317, "Total site", 3.65, "Bold")
        text(550, 317, f"{site.area:,.0f} m²", 3.5, "Bold", ink, "r")
        text(579, 317, "100%", 3.5, "Bold", ink, "r")
        para(
            409,
            322,
            f"The dome covers {pi * dr**2:,.0f} m² in projection and overlaps these uses. Landscape reserve includes the tree opening and all unallocated margins. Area values are rounded.",
            171,
            3.2,
            4.65,
            grey,
        )
        box2(409, 349, 171, 47, dark)
        label(415, 358, "Reading the plan", "#D3E9A7", 2.86)
        para(
            415,
            363,
            f"The tree marks the origin. The dome center sits {abs(dy):g} m south. The site, portals and access points are design proposals. Plant symbols indicate character only. See MP-02 for coordinates and MP-03 for heights.",
            158,
            3.58,
            5.3,
            white,
        )
        pdf.showPage()

    plan1()

    def grid2():
        header(
            2,
            "Dimensions and control grid",
            "10 m grid    /    Local coordinates in metres    /    1:500",
        )
        geo(site, "#FAFCF7")
        geo(pave, "#F3E8CC", "#AF986E", 0.24)
        geo(dome, None, teal, 0.48)
        for id, sh in foot.items():
            geo(sh, "#CDE9EB" if id[0] == "W" else "#E3F0E8", teal, 0.35)
        geo(projection, None, amber, 0.29, [1.8, 1])
        for letter, x in gridX.items():
            u = M(x, 0)[0]
            line2(
                u,
                64,
                u,
                385,
                "#AFC9BC" if x % 50 == 0 else "#C8D9CE",
                0.22 if x % 50 == 0 else 0.14,
                [3, 0.9],
            )
            ci(u, 59, 3.2, ink if x == 0 else paper, ink, 0.23)
            text(u, 60.25, letter, 3.12, "Bold", white if x == 0 else dark, "c")
            text(u, 390, signed(x), 2.88, "Mono", teal, "c")
        for n, y in gridY.items():
            v = M(0, y)[1]
            line2(
                29,
                v,
                389,
                v,
                "#AFC9BC" if y % 50 == 0 else "#C8D9CE",
                0.22 if y % 50 == 0 else 0.14,
                [3, 0.9],
            )
            ci(23, v, 3.12, ink if y == 0 else paper, ink, 0.23)
            text(23, v + 1.05, n, 2.91, "Bold", paper if y == 0 else ink, "c")
            text(392, v + 1.05, signed(y), 2.88, "Mono", teal)
        # Datum axes. Section cut at X=0, facing east.
        plan_base()
        line2(29, 205, 389, 205, amber, 0.45, [5, 1, 1, 1])
        line2(209, 65, 209, 385, amber, 0.46, [5, 1, 1, 1])
        for y in [72, 377]:
            line2(209, y, 218, y, ink, 0.6)
            poly([(214, y - 1.5), (218, y), (214, y + 1.5)], ink)
            pin(204.7, y, "A", dark, 3.4, 3.1)
        # Diameter strings and center marks
        for key, n, x, y, r, z, top, ty in raw:
            a, b = M(x, y)
            if key[0] == "W":
                coord_plus(a, b, 2, sea, 0.25)
                onwhite(a, b + 12, key + "   Ø" + fs(2 * r), 2.9, "Bold", sea, 0.7)
            elif key == "B01":
                coord_plus(a, b, 3.3, amber, 0.53)
                onwhite(a, b - 6, f"O  /  {disp_grid(0, 0)}", 3.7, "Bold", dark)
                onwhite(a, b + 8, f"Ø{rootR * 2:g} void", 3.08, "Mono", teal)
                onwhite(a, b - 28, f"B01    Ø{2 * r:g}", 4.2, "Bold", ink)
            else:
                coord_plus(a, b, 2.8, amber, 0.38)
                onwhite(a, b - 5, key, 4.2, "Bold", ink, 1)
                onwhite(a, b + 8, "Ø" + fs(2 * r), 3.3, "Mono", ink, 0.9)
        # Show service and public centerlines
        for k, g in segs.items():
            if k not in ["P13", "P01", "P03", "P04"]:
                poly([M(*pt) for pt in g.coords], None, "#A88456", 0.27, [1.3, 0.88], False)
        rim_entry()
        for k, n, x, y, z in ref:
            if not k.startswith("CP"):
                continue
            a, b = M(x, y)
            ci(a, b, 2.1, paper, ink, 0.27)
            coord_plus(a, b, 3, ink)
            poly([(a, b), (a + 1.9, b), (a, b - 1.9)], ink)
            text(a + 4, b + 1, k, 3.2, "Bold", ink)
        a, b = M(dx, dy)
        coord_plus(a, b, 2.9, amber, 0.5)
        onwhite(a + 14, b + 1.2, "D01  /  " + disp_grid(dx, dy), 3, "Bold", amber)
        for txt, _, x, y, _ in ref:
            if txt.startswith("G"):
                a, b = M(x, y)
                ci(a, b, 1.35, amber)
                onwhite(a + 13, b + 1, txt, 2.85, "Bold", amber)
        xx = [M(v, 0)[0] for v in [west, dx - dr, dx + dr, east]]
        yy = [M(0, v)[1] for v in [north_limit, dy + dr, dy - dr, south]]
        for i in range(3):
            dimh(
                xx[i],
                xx[i + 1],
                48.5,
                f"{2 * dr:.2f}   /   dome span" if i == 1 else fs((xx[i + 1] - xx[i]) / 2),
            )
            dimv(14, yy[i], yy[i + 1], f"{2 * dr:.2f}" if i == 1 else fs((yy[i + 1] - yy[i]) / 2))
        for x in xx:
            line2(x, 46.6, x, 55, ink, 0.18)
        for y in yy:
            line2(12, y, 19, y, ink, 0.18)
        # Distances between setting-out axes
        for ids, row, yy in [(("B02", "B01", "B03"), 117, 185), (("B05", "B01", "B04"), 341, 316)]:
            axes = [M(items[key]["x"], 0)[0] for key in ids]
            for x in axes:
                line2(x, yy, x, row + (3 if row > yy else -3), grey, 0.23, [1, 0.85])
            for a, b in itertools.pairwise(axes):
                dimh(a, b, row, f"{(b - a) / 2:.2f}", None, grey, 3.5)
        onwhite(148, 108, "PAVILION AXES", 2.75, "Bold", grey)
        for y in [M(0, 0)[1], M(0, fy)[1]]:
            line2(325, y, 369, y, grey, 0.23, [1, 0.85])
        dimv(366, M(0, 0)[1], M(0, fy)[1], f"{abs(fy):.2f}    /    TREE TO FORUM", None, grey, 3.55)
        label(38, 201.5, "Y = 0", amber, 2.9)
        label(351, 201.5, "+X  East", amber, 2.9)
        label(216, 97, "+Y   North", amber, 2.8)
        onwhite(327, 144, f"D01   /   Ø{dr * 2:g}", 3.4, "Bold", teal)
        scale(29, 400.2)
        label(389, 401, "X and Y at margins    /    A-A on MP-03", grey, 2.6, "r")
        sub(50, "01    /    EC-LOCAL    •    right-handed")
        para(
            409,
            55,
            "<b>O = (0, 0, 0)</b> at the tree axis and nominal garden level. X increases east, Y north and Z up. One unit is one metre. Project north is a drawing convention. Geographic position, rotation and vertical offset remain open.",
            171,
            3.54,
            4.91,
        )
        sub(88, "02    /    Plan centers and thresholds")
        tabhead(
            93,
            [
                (413, "ID", "l"),
                (449, "X", "r"),
                (472, "Y", "r"),
                (501, "Ø", "r"),
                (575, "Entry (X, Y)", "r"),
            ],
        )
        for i, (id, x, y, r) in enumerate(
            [("D01", dx, dy, dr)] + [(k, x, y, r) for k, n, x, y, r, *_ in raw]
        ):
            ytop = 102 + i * 9.2
            if i % 2 == 0:
                box2(409, ytop, 171, 9.2, mint)
            yy = ytop + 5.9
            text(413, yy, id, 3.42, "Bold", teal)
            for xx, value in [(449, signed(x)), (472, signed(y)), (501, fs(2 * r))]:
                text(xx, yy, value, 3.3, "Mono", ink, "r")
            ent = " / ".join(
                f"({signed(u)}, {signed(v)})"
                for u, v, _ in items.get(id, {}).get("entries", {}).values()
            )
            text(575, yy, ent or ("G02 / G03" if id == "D01" else "n/a"), 3.3, "Mono", ink, "r")
        para(
            409,
            198,
            "E01 to E07 serve B01 to B07 at garden level. B01 also has a north service threshold, E08 on P13. E06 reaches the forum rim. The dashed outline combines the upper and ground plates of B01.",
            171,
            3.27,
            4.65,
            grey,
        )
        sub(224, "03    /    Fixed points in the local model")
        for i, (k, n, x, y, z) in enumerate(
            [controls[j] for j in ("CP1", "CP2", "CP3", "G01", "G02", "G03", "G04")]
        ):
            yy = 234 + 8.4 * i
            line2(409, yy + 2.5, 580, yy + 2.5, thin, 0.16)
            text(409, yy, k, 3.28, "Bold", teal)
            text(429, yy, n, 3.27)
            text(533, yy, disp_grid(x, y), 3.22, "Mono", grey, "r")
            text(579, yy, "(" + signed(x) + ", " + signed(y) + ")", 3.22, "Mono", dark, "r")
        para(
            409,
            295,
            f"All fixed points use Z 0.00. CP1 to CP2 measures {controls['CP2'][2] - controls['CP1'][2]:g} m east. CP1 to CP3 measures {controls['CP3'][3] - controls['CP1'][3]:g} m north. These are digital control marks only.",
            171,
            3.25,
            4.6,
            grey,
        )
        sub(321, "04    /    Transfer rules")
        para(
            409,
            327,
            f"<b>Grid</b>     {min(gridX)} to {max(gridX)} runs west to east, including I and O. Rows {min(gridY)} to {max(gridY)} run south to north. {disp_grid(0, 0)} is the tree. {disp_grid(dx, dy)} is the dome center. Grid labels and building IDs are separate.",
            171,
            3.45,
            4.85,
        )
        para(
            409,
            348,
            "<b>CAD</b>     Import at 1:1 in metres with world origin unchanged. For millimetres, multiply all components by 1,000 once. Use the control CSV for Z and the DXF for plan outlines.",
            171,
            3.45,
            4.85,
        )
        box2(409, 370, 171, 27, dark)
        label(415, 378, "Right-handed Y-up    /    same scale", "#D3E9A7", 2.65)
        text(415, 389, "(X, Y, Z)   ->   (X, Z, -Y)", 4.35, "Mono", white)
        pdf.showPage()

    grid2()

    def section():
        header(3, "Section and level schedule", "Section A-A   /   X = 0 looking east    /    1:400")

        # Looking east places project north on the left. Equal vertical and horizontal scale.
        def X(y):
            return 202 - 2.5 * y

        def Z(z):
            return 195 - 2.5 * z

        edges = [north_limit, dy + dr, dy - dr, south]
        for i, (a, b) in enumerate(itertools.pairwise(edges)):
            dimh(X(a), X(b), 51, f"{a - b:.2f}" + ("    /    projected span" if i == 1 else ""))
        for v in edges:
            line2(X(v), 49.5, X(v), 196, thin, 0.18, [2, 1])
        for yy in list(gridY.values())[1:-1]:
            x = X(yy)
            line2(x, 73, x, 195, "#DAE3D9", 0.16, [3, 1])
        for z in [0, 10, 20, 30, 40, dh]:
            line2(27, Z(z), 427, Z(z), "#C4D7CD", 0.2, [3, 1])
            text(24, Z(z) + 1.1, fr(z), 2.95, "Mono", grey, "r")
        label(27, 65, "North    /    Service", dark, 2.7)
        label(427, 65, "South    /    Arrival", dark, 2.7, "r")
        outline = [(X(y), Z(shell(0, y))) for y in [dy + dr - 2 * dr * i / 1400 for i in range(1401)]]
        poly(outline, "#EEF5EE", None)
        # The steps illustrate a profile between the modelled floor and rim.
        ground = [(X(north_limit), Z(0)), (X(fy + frim), Z(0))]
        for sign in (1, -1):
            start, stop = (frim, ffloor) if sign == 1 else (-ffloor, -frim)
            z0, z1 = (0, fbase) if sign == 1 else (fbase, 0)
            if sign < 0:
                ground.append((X(fy + start), Z(z0)))
            for j in range(1, 7):
                u = X(fy + start + (stop - start) * j / 6)
                ground.extend([(u, Z(z0 + (z1 - z0) * (j - 1) / 6)), (u, Z(z0 + (z1 - z0) * j / 6))])
        ground.append((X(south), Z(0)))
        poly(ground + [(X(south), 203), (X(north_limit), 203)], "#DCD8BB")
        for x in range(29, 424, 4):
            if x < 277 or x > 343:
                line2(x, 202.5, x + 4, 196, "#AAA888", 0.2)
        poly(ground, None, ink, 0.68, closed=False)
        for y in range(-70, 60, 10):
            x = X(y)
            line2(x, Z(shell(0, y)), x, 195, "#C3D6CA", 0.19, [2, 1])
        for z in [10, 20, 30, 40]:
            u = dr * sqrt(1 - (z / dh) ** 2)
            line2(X(dy + u), Z(z), X(dy - u), Z(z), "#CEE0D5", 0.16, [2, 1])
        poly(outline, None, teal, 0.69, closed=False)
        for y in range(-80, 61, 10):
            ci(X(y), Z(shell(0, y)), 0.92, paper, teal, 0.26)
        for u in (X(dy + dr), X(dy - dr)):
            box2(u - 0.7, 191, 1.4, 5, teal)
        for y in [0, dy, fy]:
            x = X(y)
            line2(x, Z(shell(0, y)) - 4, x, 206, amber, 0.26, [3, 1, 1, 1])
        for lo, hi in plan.section_paving():
            line2(X(hi), Z(0) - 0.85, X(lo), Z(0) - 0.85, "#BB8548", 0.62)
        # Glazed zones recessed from plate edges, indicative only.
        for i, (id, x, y, r, z) in enumerate(plates):
            w = sqrt(r * r - x * x)
            for sign in [-1, 1]:
                edge = y + sign * w
                start = sign * rootR
                xa, xb = sorted([X(start), X(edge)])
                if i + 1 < len(plates):
                    nx, ny, nr, next_z = plates[i + 1][1:]
                    e2 = ny + sign * sqrt(nr**2 - nx**2)
                    wx = min(abs(edge), abs(e2)) - 1.7
                    ya, yb = sorted([X(start), X(sign * wx)])
                    box2(ya, Z(next_z), yb - ya, Z(z) - Z(next_z), "#BDDCD9", teal, 0.26)
                    for m in range(1, 6):
                        planx = ya + m * (yb - ya) / 6
                        line2(planx, Z(z), planx, Z(next_z), teal, 0.16)
                box2(xa, Z(z), xb - xa, 1.07, dark)
                line2(xa, Z(z) - 0.32, xb, Z(z) - 0.32, teal, 0.21)
        for y in [rootR, -rootR]:
            line2(X(y), Z(plates[-1][-1] + 1.5), X(y), Z(-3), amber, 0.23, [1.2, 0.75])
        # Living tree silhouette inside the study envelope.
        rnd = random.Random(230)
        tx = X(0)
        box2(
            X(crownR),
            Z(crownZ),
            X(-crownR) - X(crownR),
            Z(crownBaseZ) - Z(crownZ),
            None,
            teal,
            0.28,
            [2, 1.1],
        )
        for i in range(126):
            a = rnd.uniform(0, 2 * pi)
            rho = sqrt(rnd.uniform(0.01, 1))
            cx = tx + 34.8 * rho * cos(a)
            cy = Z((crownZ + crownBaseZ) / 2) + 12.1 * rho * sin(a)
            ci(
                cx,
                cy,
                rnd.uniform(2.1, 5.0),
                rnd.choice(["#95BD8A", "#AACE7D", "#90BC79", "#739E74", "#B5CC86", "#70A284"]),
                "#739D70",
                0.14,
            )
        poly(
            [
                (tx - 4, 195),
                (tx - 2.4, 190),
                (tx - 1.65, 146),
                (tx - 4, 132),
                (tx, 134),
                (tx + 4.4, 128),
                (tx + 1.8, 151),
                (tx + 2.5, 190),
                (tx + 5, 195),
            ],
            "#496C4D",
        )
        for i in range(-5, 6):
            poly(
                [
                    (tx, 149),
                    (tx + i * 2.05, 134 + rnd.uniform(-3, 2)),
                    (tx + i * 4, 125 + rnd.uniform(-3, 4)),
                    (tx + i * 6.3, 121 + rnd.uniform(-6, 6)),
                ],
                None,
                "#4C724B",
                0.82,
                closed=False,
            )
        ci(tx, 195, 1.15, amber)
        # Illustrative scale figures on the same cut.
        for x, z in [(86, 0), (112, 0), (173, 5), (231, 0), (319, -1.5), (366, 0), (263, 0)]:
            groundy = Z(z)
            ci(x, groundy - 3.75, 0.54, dark)
            line2(x, groundy - 3, x, groundy - 1.55, dark, 0.8)
            for d in [-1, 1]:
                line2(x, groundy - 1.6, x + 0.44 * d, groundy - 0.1, dark, 0.31)
                line2(x, groundy - 2.96, x + 0.65 * d, groundy - 1.9, dark, 0.31)
        # Leader targets are section intersections, label locations are paper layout.
        leaders = [
            (X(dy), Z(dh), 264, 68, "D01   /   " + fr(dh), "l"),
            (X(0.8 * crownR), Z(crownZ), 151, 115, "Crown limit   " + fr(crownZ), "r"),
            (X(fy), Z(fbase), 354, 174, "Forum   " + fr(fbase), "l"),
        ]
        positions = {
            "RF": (129, 136, "r"),
            "L03": (266, 144, "l"),
            "L02": (269, 163, "l"),
            "L01": (274, 177, "l"),
        }
        for level, xc, yc, r, z in plates[1:]:
            lx, ly, align = positions[level]
            edge = yc + (1 if align == "r" else -1) * sqrt(r * r - xc * xc)
            leaders.append(
                (X(edge), Z(z), lx, ly, ("Roof" if level == "RF" else level) + "   " + fr(z), align)
            )
        for px, py, tx2, ty, txt, align in leaders:
            linkx = tx2 - 2 if align == "l" else tx2 + 2
            poly(
                [(px, py), (px + (linkx - px) * 0.45, ty - 1), (linkx, ty - 1)],
                None,
                grey,
                0.26,
                closed=False,
            )
            ci(px, py, 0.66, amber)
            text(tx2, ty, txt, 3.20, "Bold", dark, align)
        for y in gridY.values():
            x = X(y)
            line2(x, 203, x, 205, ink, 0.22)
            text(x, 210, signed(y), 2.98, "Mono", grey, "c")
        label(26, 218, "Y    /    m", teal, 2.4)
        for y, n in [(0, "O   /   TREE"), (dy, "D01"), (fy, "B06   /   FORUM")]:
            label(X(y), 218, n, amber, 2.5, "c")
        for j in range(4):
            box2(27 + j * 25, 228, 25, 2.6, ink if j % 2 == 0 else paper, ink, 0.2)
            text(27 + j * 25, 226.5, fs(j * 10), 2.6, "Mono", dark, "c")
        text(127, 226.5, "40 m", 2.6, "Mono", dark, "c")
        label(135, 230, "1:400    /    Equal scales", grey, 2.55)
        text(
            427,
            230,
            "Upper envelope shown through both portals. Opening details remain open.",
            3.1,
            "Text",
            grey,
            "r",
        )
        sub(50, "01    /    Envelope studies", 450, 580)
        para(
            450,
            56,
            f"<b>D01</b> is an upper half-ellipsoid. Its spring line is at garden level. The apex is {dh:g} m above ({dx:g}, {dy:g}). The tree axis sits {abs(dy):g} m north of the apex.",
            130,
            3.52,
            4.98,
        )
        box2(450, 85, 130, 22, mint)
        text(455, 94, f"r² = X² + (Y + {-dy:g})²", 3.64, "Mono")
        text(455, 102, f"Z = {dh:g} × sqrt(1 - r² / {dr:g}²)", 3.64, "Mono")
        edge_z = shell(0, crownR)
        para(
            450,
            112,
            f"Apply inside r = {dr:g} m. At the tree axis the shell reaches {fr(shell(0, 0))} m. The crown study spans {fr(crownBaseZ)} to {fr(crownZ)} m at radius {crownR:g} m. At its north edge the shell reaches {fr(edge_z)} m, leaving {edge_z - crownZ:.2f} m before framing and services.",
            130,
            3.42,
            4.87,
        )
        sub(159, "02    /    Scope of section", 450, 580)
        para(
            450,
            165,
            f"The cut shows the floor levels and the {2 * rootR:g} m opening. Tree shape, glazing and seating profiles are illustrative. The basins sit off the cut at X = ±{abs(items['W01']['x']):g} m.",
            130,
            3.45,
            4.9,
        )
        para(
            450,
            192,
            f"The forum floor is {2 * ffloor:g} m across, {abs(fbase):.2f} m below the {2 * frim:g} m rim. The path reaches the rim. Step-free descent, exits and drainage need separate design.",
            130,
            3.45,
            4.9,
        )
        sub(252, "03    /    B01 floor plates", 13, 201)
        tabhead(
            258,
            [
                (17, "Level", "l"),
                (66, "X", "r"),
                (89, "Y", "r"),
                (119, "Ø m", "r"),
                (157, "Z", "r"),
                (197, "Plan m²", "r"),
            ],
            13,
            188,
        )
        for i, (id, x, y, r, z) in enumerate(plates):
            a = 267 + i * 10.3
            if not i % 2:
                box2(13, a, 188, 10.3, mint)
            text(17, a + 6.7, id, 3.55, "Bold", teal)
            for u, v in [
                (66, signed(x)),
                (89, signed(y)),
                (119, fs(r * 2)),
                (157, fr(z)),
                (197, f"{pi * (r * r - rootR * rootR):,.1f}"),
            ]:
                text(u, a + 6.7, v, 3.45, "Mono", dark, "r")
        para(
            13,
            324,
            "All plates share the same circular opening centered at O. Offset only the outer circle. Areas subtract the opening and include any terrace within the plate. RF is the roof terrace. These areas do not establish enclosed floor area.",
            188,
            3.55,
            5.05,
        )
        east_edge = max(x + r for _, x, y, r, z in plates)
        arc = routes["P05"]
        para(
            13,
            352,
            f"The plates extend up to {east_edge:g} m east of O. The garden arc begins at radius {arc['parameters']['radius'] - arc['width'] / 2:g} m. L01 projects over W02 and L02 over W01. Check structure, drainage and headroom at both basins and the entry.",
            188,
            3.55,
            5.05,
        )
        sub(252, "04    /    Walk dimensions", 217, 422)
        tabhead(
            258,
            [(221, "Path", "l"), (259, "Function", "l"), (364, "Width", "r"), (417, "Setting out", "r")],
            217,
            205,
        )
        for j, (key, route) in enumerate(routes.items()):
            a = 267 + j * 6.45
            if j % 2 == 0:
                box2(217, a, 205, 6.45, mint)
            start, end = route["points"][0], route["points"][-1]
            if route["kind"] in ("arc", "circle"):
                setting = f"R{route['parameters']['radius']:g} at " + (
                    "B06" if route["kind"] == "circle" else "O"
                )
            elif route["kind"] == "line_then_cubic":
                setting = "Line + cubic"
            elif start[0] == end[0]:
                setting = f"Y {signed(start[1])} to {signed(end[1])}"
            elif start[1] == end[1]:
                setting = f"X {signed(start[0])} to {signed(end[0])}"
            else:
                setting = f"to ({signed(end[0])}, {signed(end[1])})"
            text(221, a + 4.4, key, 3.06, "Bold", teal)
            text(259, a + 4.4, route["name"], 3.11)
            text(364, a + 4.4, width(key) + " m", 3.07, "Mono", ink, "r")
            text(417, a + 4.4, setting, 3.07, "Mono", ink, "r")
        para(
            217,
            355,
            "Radii refer to centerlines. Widths are nominal paved widths. The JSON file supplies the curve control points and paving boundaries. Routes meet at the garden datum. Gradients and crossfalls are pending a site survey.",
            205,
            3.5,
            5.02,
        )
        sub(252, "05    /    Model limits", 439, 580)
        para(
            439,
            260,
            f"<b>Scale basis</b>     The {2 * frim:g} m forum and {2 * items['B01']['radius']:g} m tree building establish the working scale. The {2 * dr:g} m dome leaves {east - dx - dr:g} m east and west margins and {north_limit - dy - dr:g} m north and south margins to the site edge.",
            141,
            3.52,
            4.93,
        )
        para(
            439,
            292,
            "<b>Program</b>     The secondary dome reserves an unassigned space. The separate Neon Haven rooftop study has no site allocation.",
            141,
            3.52,
            4.93,
        )
        para(
            439,
            315,
            "<b>Next coordination</b>     Verify site boundaries, grades, solar orientation, arrival and service access, structural loads, water treatment, root protection and the enclosure strategy.",
            141,
            3.5,
            4.9,
        )
        box2(439, 346, 141, 39, dark)
        label(445, 355, "Reference hierarchy", "#D3E9A7", 2.72)
        para(
            445,
            360,
            "Use the JSON for geometry, the CSV for point transfer and the DXF for drafting. Keep the EC-LOCAL origin when linking disciplines.",
            129,
            3.65,
            5.12,
            white,
        )
        pdf.showPage()

    section()

    pdf.save()
