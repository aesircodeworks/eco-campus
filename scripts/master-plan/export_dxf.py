"""Two modelspace DXFs. Shared layers use the same purpose, units and reference."""

from math import cos, radians, sin

import ezdxf
from ezdxf import units
from ezdxf.enums import TextEntityAlignment

from model import Plan, polar, rings


def fs(value):
    return f"{value:g}"


def dl(lay):
    return {"layer": lay}


def save(doc, path):
    # ezdxf adds class records from a set. Stabilize their order across hash seeds.
    doc.classes.add_required_classes(doc.dxfversion)
    doc.classes.classes = dict(sorted(doc.classes.classes.items()))
    with path.open("w", encoding="utf-8", newline="\n") as stream:
        doc.write(stream)


def export_dxf(plan: Plan, out):
    # Control metadata at document creation as well as at write time.
    previous = ezdxf.options.write_fixed_meta_data_for_testing
    try:
        ezdxf.options.write_fixed_meta_data_for_testing = True
        export_plan(plan, out)
        export_heights(plan, out)
    finally:
        ezdxf.options.write_fixed_meta_data_for_testing = previous


def export_plan(plan: Plan, out):
    site, gridX, gridY, raw, plates = plan.site, plan.gridX, plan.gridY, plan.raw, plan.plates
    ref, thresholds, pave, routes = plan.ref, plan.thresholds, plan.pave, plan.routes
    west, south, east, north = site.bounds
    dx, dy, radius, _ = plan.D
    # DXF plan. All modelspace entities are planar at Z0, including those showing upper projections.
    doc = ezdxf.new("R2013", units=units.M)
    doc.header["$LUNITS"] = 2
    doc.header["$MEASUREMENT"] = 1
    doc.header["$PDMODE"] = 35
    doc.header["$PDSIZE"] = 0.6
    doc.header["$INSBASE"] = (0, 0, 0)
    cad = doc.modelspace()
    layers = {
        "S-BOUNDARY": 7,
        "S-GRID": 8,
        "S-CONTROL": 1,
        "A-BUILDING": 3,
        "A-OPEN": 92,
        "A-ATRIUM": 94,
        "A-DOME": 5,
        "A-UPPER": 8,
        "L-BASIN": 4,
        "L-PAVE": 30,
        "L-PATH-AXIS": 34,
        "A-ENTRY": 1,
        "A-TEXT": 7,
        "A-DIM": 2,
        "A-SECTION": 6,
    }
    for k, idx in layers.items():
        doc.layers.add(k, color=idx)
    doc.linetypes.add("EC_DASH", pattern=[1.8, 1.15, -0.65])
    for k in ("A-SECTION", "L-PATH-AXIS", "A-UPPER"):
        doc.layers.get(k).dxf.linetype = "EC_DASH"

    def cl(a, b, ly):
        cad.add_line(a, b, dxfattribs=dl(ly))

    def cc(x, y, r, ly):
        cad.add_circle((x, y), r, dxfattribs=dl(ly))

    def ct(x, y, s, h=0.9, ly="A-TEXT", rot=0):
        cad.add_text(s, dxfattribs={"layer": ly, "height": h, "rotation": rot}).set_placement(
            (x, y), align=TextEntityAlignment.MIDDLE_CENTER
        )

    def cross(x, y, r, ly):
        cl((x - r, y), (x + r, y), ly)
        cl((x, y - r), (x, y + r), ly)

    cad.add_lwpolyline(list(site.exterior.coords)[:-1], close=True, dxfattribs=dl("S-BOUNDARY"))
    for a, x in gridX.items():
        cl((x, south), (x, north), "S-GRID")
        ct(x, north + 2, a, 1, "S-GRID")
    for a, y in gridY.items():
        cl((west, y), (east, y), "S-GRID")
        ct(west - 2, y, a, 1, "S-GRID")
    cc(dx, dy, radius, "A-DOME")
    cc(0, 0, plan.rootR, "A-ATRIUM")
    cc(plan.items["B06"]["x"], plan.items["B06"]["y"], plan.forum_radius, "A-OPEN")
    for k, n, x, y, r, z, t, ty in raw:
        ly = "L-BASIN" if k.startswith("W") else "A-OPEN" if k in ["B05", "B06"] else "A-BUILDING"
        cc(x, y, r, ly)
        cross(x, y, 0.85, "S-CONTROL")
        ct(x, y + 1.7, k if k.startswith("W") else k + "  " + n, 0.75 if k.startswith("W") else 1.0)
        if not k.startswith("W"):
            ct(x, y - 1.9, "D " + fs(2 * r) + " m", 0.8)
    for level, x, y, r, z in plates[1:]:
        cc(x, y, r, "A-UPPER")
        ct(x + 1.25, y + r - 1, level + " +" + fs(z), 0.65, "A-UPPER")
    for k, n, x, y, z in ref:
        cad.add_point((x, y), dxfattribs=dl("S-CONTROL"))
        cross(x, y, 0.8, "S-CONTROL")
        if k not in ("O", "SW", "NW", "NE", "SE"):
            ct(x + 2.5, y + 1.25, k, 0.85, "S-CONTROL")
    for eid, (bid, rid, x, y) in thresholds.items():
        cc(x, y, 0.35, "A-ENTRY")
        ct(x + 1.65, y + 0.85, eid, 0.65, "A-ENTRY")
    for ring in rings(pave):
        cad.add_lwpolyline(ring[:-1], close=True, dxfattribs=dl("L-PAVE"))
    for k, r in routes.items():
        ly = "L-PATH-AXIS"
        p = r["parameters"]
        if r["kind"] == "circle":
            cc(*p["center"], p["radius"], ly)
        elif r["kind"] == "arc":
            cad.add_arc(p["center"], p["radius"], p["start_deg"], p["end_deg"], dxfattribs=dl(ly))
        else:
            cad.add_lwpolyline(r["points"], dxfattribs=dl(ly))

    cl((0, south - 4), (0, north + 4), "A-SECTION")
    for y in (north - 3.5, south + 4):
        cad.add_line((0, y), (4.5, y), dxfattribs={"layer": "A-SECTION", "linetype": "CONTINUOUS"})
        cad.add_solid([(2.5, y - 0.75), (4.5, y), (2.5, y + 0.75)], dxfattribs=dl("A-SECTION"))
        ct(-2.15, y, "A", 1.3, "A-SECTION")
    ct(0, -103, "ECO CAMPUS   /   P01   /   EC-LOCAL   /   METRES   /   CONCEPT ONLY", 1.5)
    ct(
        0,
        -107,
        "+Y PROJECT NORTH    /    O = TREE AXIS    /    FLAT PLAN AT Z=0    /    SEE CONTROL CSV FOR HEIGHTS",
        0.95,
    )
    for p1, p2, base, angle in [
        ((west, north), (east, north), (west, north + 8), 0),
        ((east, south), (east, north), (east + 8, south), 90),
        ((dx - radius, dy), (dx + radius, dy), (dx - radius, south - 8), 0),
    ]:
        dim = cad.add_linear_dim(
            base=base,
            p1=p1,
            p2=p2,
            angle=angle,
            override={
                "dimtxt": 1.25,
                "dimasz": 1.15,
                "dimdec": 2,
                "dimexo": 0.75,
                "dimexe": 0.55,
                "dimgap": 0.4,
            },
            dxfattribs=dl("A-DIM"),
        )
        dim.render()
    doc.set_modelspace_vport(height=214, center=(0, -14))
    save(doc, out / "EC-P01-Site.dxf")


def export_heights(plan: Plan, out):
    site, pave, plates, rootR, raw, pts = (
        plan.site,
        plan.pave,
        plan.plates,
        plan.rootR,
        plan.raw,
        plan.pts,
    )
    # Reference drawing with shared XYZ. Layered design envelopes, no structural detail.
    m3 = ezdxf.new("R2013", units=units.M)
    m3.header["$MEASUREMENT"] = 1
    m3.header["$INSBASE"] = (0, 0, 0)
    m3.header["$PDMODE"] = 35
    m3.header["$PDSIZE"] = 0.7
    ms = m3.modelspace()
    for l, h in [
        ("S-BOUNDARY", 7),
        ("A-DOME", 5),
        ("L-TREE", 94),
        ("L-TRUNK", 92),
        ("L-PAVE", 30),
        ("A-B01", 3),
        ("A-B02", 30),
        ("A-B03", 30),
        ("A-B04", 30),
        ("A-B05", 30),
        ("A-B06", 22),
        ("A-B07", 4),
        ("L-BASIN", 4),
        ("S-CONTROL", 1),
    ]:
        m3.layers.add(l, color=h)

    def ring(l, x, y, z, r):
        ms.add_circle((x, y, z), r, dxfattribs=dl(l))

    def wire(l, p):
        ms.add_polyline3d(p, dxfattribs=dl(l))

    def span(l, x, y, r, base, top, n=12):
        for ang in range(0, 360, 360 // n):
            a, b = polar(x, y, r, ang)
            ms.add_line((a, b, base), (a, b, top), dxfattribs=dl(l))

    def shell3(l, x, y, r, h, n):
        for angle in range(0, 90, 15):
            ring(l, x, y, h * sin(radians(angle)), r * cos(radians(angle)))
        for a in range(0, 360, 360 // n):
            wire(l, [(*polar(x, y, r * cos(radians(t)), a), h * sin(radians(t))) for t in range(91)])

    def boundary(layer, points):
        if points[0] != points[-1]:
            raise ValueError("Expected closed ring on " + layer)
        ms.add_polyline3d([(x, y, 0) for x, y in points[:-1]], close=True, dxfattribs=dl(layer))

    boundary("S-BOUNDARY", list(site.exterior.coords))
    for path in rings(pave):
        boundary("L-PAVE", path)
    for name, x, y, r, z in plates:
        ring("A-B01", x, y, z, r)
        ring("A-B01", 0, 0, z, rootR)
    for k, n, x, y, r, z, t, ty in raw:
        if k == "B01":
            continue
        if k == "B06":
            ring("A-" + k, x, y, t, r)
            ring("A-" + k, x, y, z, plan.forum_radius)
        elif k == "B07":
            shell3("A-" + k, x, y, r, t, 12)
        elif k.startswith("W"):
            ring("L-BASIN", x, y, z, r)
            ring("L-BASIN", x, y, t, r)
        else:
            ring("A-" + k, x, y, z, r)
            if z != t:
                ring("A-" + k, x, y, t, r)
                span("A-" + k, x, y, r, z, t, 8)
    shell3("A-DOME", *plan.D, 24)
    ms.add_line((0, 0, 0), (0, 0, plan.crownZ), dxfattribs=dl("L-TRUNK"))
    for height in (plan.crownBaseZ, plan.crownZ):
        ring("L-TREE", 0, 0, height, plan.crownR)
    span("L-TREE", 0, 0, plan.crownR, plan.crownBaseZ, plan.crownZ, 8)
    for x, y, z in sorted({(x, y, z) for key, txt, x, y, z, g, role in pts}):
        ms.add_point((x, y, z), dxfattribs=dl("S-CONTROL"))
    m3.set_modelspace_vport(height=205, center=(0, -10))
    save(m3, out / "EC-P01-Heights-3D.dxf")
