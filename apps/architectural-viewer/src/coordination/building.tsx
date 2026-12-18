import { requireFacilityIdentity } from '@aesircodeworks/eco-campus'
import { ViewLink } from '@/components/ViewLink'
import { Children, type ReactNode, Fragment } from 'react'
import { StudyButton } from '@/components/Study'
import * as T from 'three'
import { plates, polar, type XYZ } from '@aesircodeworks/eco-campus/core'
import {
  annual,
  yearCSV,
  months,
  coordinate,
  frameParts,
  haunches,
  spans,
  clashCSV,
  csv,
  layouts,
  occupancy,
  occupancyCSV,
  type LayoutId,
  type Year,
  type Occupancy,
} from '@aesircodeworks/eco-campus/coordination'
import { type Stage, green, amber, blue } from './stage'
import { type Screen, opts, bar, pair, rows, note, eyebrow, nextPair, m, mwh, num } from './ui'
export const buildModes = {
  frame: 'Frame',
  routes: 'Services',
  use: 'Use',
  year: 'Year',
  review: 'Review',
}
const platesBar = () => Object.fromEntries(plates.map((v, i) => [i, v.id]))
export function buildingStudy(s: Stage) {
  const c = s.model
  const base = coordinate(c, false),
    revised = coordinate(c)
  const parts = [frameParts(c, false), frameParts(c, true)]
  const braces = haunches(c.frame.members)
  const people = new Map<string, Occupancy>()
  function crowd(i: number, layout: LayoutId, d: number) {
    const k = i + layout + d
    if (!people.has(k)) people.set(k, occupancy(c, i, layout, d))
    return people.get(k)!
  }
  const history = new Map<string, Year>()
  function year(auto: boolean, closed: boolean) {
    const k = String(auto) + closed
    if (!history.has(k)) history.set(k, annual({ auto, closed }))
    return history.get(k)!
  }
  let focus = 0
  const initial = {
    variant: 'refined',
    study: 'wing',
    floor: '2',
    filter: 'Frame',
    layout: 'pulled',
    diam: '0.9',
    shell: 'open',
    month: '3',
    scope: 'all',
  }
  const state = { ...initial }
  function input(k: string, v: string) {
    if (Object.hasOwn(state, k)) {
      state[k as keyof typeof state] = v
      if (k === 'study' || k === 'filter' || k === 'floor') focus = 0
    }
    if (k === 'focus') focus = Number(v)
  }
  function cmd(id: string) {
    if (id === 'prev') focus--
    if (id === 'next') focus++
    if (id === 'reset') {
      Object.assign(state, initial)
      focus = 0
    }
  }
  const ix = (n: number) => ((focus % n) + n) % n
  function frame(mode: string, refined: boolean, selected: string, second: string) {
    const spaces = (refined ? revised : base).spaces
    for (const p of parts[+refined]) {
      if (
        (mode === 'pit' && p.i > 1) ||
        (mode === 'wing' && p.i > 2) ||
        (mode === 'roots' && p.i > 1) ||
        (mode === 'east' && p.i > 3)
      )
        continue
      if (mode === 'access' && p.i !== spaces[ix(spaces.length)].floor) continue
      const key = p.id === selected || p.id === second
      const load = mode === 'wing' && c.frame.traces[1].ids.has(p.id)
      const slab = p.family === 'slabs'
      if (mode === 'roots' && p.i === 1 && p.family !== 'columns') continue
      if (mode === 'east' && p.i === 3 && p.id !== 'L03-C14') continue
      if (mode === 'pit' && p.i === 1 && p.family !== 'core') continue
      const color = key
        ? amber
        : load || p.revision
          ? green
          : p.family === 'reserve'
            ? 0x719884
            : p.family === 'pads'
              ? 0xc5cec8
              : p.family === 'columns'
                ? 0xf4f1e8
                : 0xf8f9f4
      const a =
        key || load
          ? 1
          : slab
            ? 0.105
            : p.family === 'reserve'
              ? 0.32
              : mode === 'routes'
                ? 0.23
                : 1
      const obj = s.add(p.geometry, color, a, false)
      obj.position.z = p.z
    }
    if (refined && mode !== 'access' && mode !== 'roots' && mode !== 'pit')
      for (const h of braces)
        s.add(h.geometry, h.member === 'L02-E19' ? amber : green, 1, false).position.z = h.z
  }
  function render(mode: string): Screen {
    const sections: ReactNode[] = []
    let rail: ReactNode = null,
      title = '',
      subtitle = '',
      center: XYZ = [0, 0, 6],
      span = 76,
      id = mode
    let filename = 'P03.15-Clashes'
    let download = () => clashCSV(report)
    const refined = state.variant === 'refined',
      report = refined ? revised : base
    const version = bar({ baseline: 'P03.14', refined: 'Refined' }, state.variant, 'variant=')
    const i = Number(state.floor)
    const p = plates[i]
    const levels = bar(platesBar(), state.floor, 'floor=')
    if (mode === 'frame') {
      const view = state.study
      id += view
      title = 'Structure & foundations'
      sections.push(
        <>
          {opts(
            'study',
            'Study',
            {
              wing: 'L02 · West cantilever',
              east: 'L03 · East transfer',
              roots: 'L00 · Root protection',
              pit: 'L00 · Lift pit',
              access: 'Access reservations',
              basins: 'Basin overhangs',
            },
            view,
          )}
          {version}
        </>,
      )
      frame(
        view,
        refined,
        view === 'wing' ? 'L02-E19' : view === 'east' ? 'L03-C14' : '',
        view === 'east' ? 'L02-B01' : '',
      )
      if (view === 'wing') {
        const tip = c.frame.traces[1].tip
        subtitle = 'L02 · West cantilever'
        sections.push(
          <>
            {pair(
              'Slab projection',
              m(report.projection.length),
              'Outer beam',
              tip.measure.split(' run')[0],
            )}
            {rows({
              Beam: tip.id,
              'Tapered webs': refined ? braces.length : 0,
              'Transfer axes': report.supports.filter((q) => q.kind === 'Transfer').length,
              'Eccentric pads': report.supports.filter((q) => q.kind === 'Eccentric pad').length,
            })}
            {note(
              'Select P03.14 to compare. Green follows the bearing line and proposed webs. Amber marks the longest outer member.',
            )}
            {note(
              'The 7.28 m and 7.96 m dimensions use different starting points. Stiffness, joints, torsion and loads remain open.',
              true,
            )}
          </>,
        )
        s.label([-21, -8.7, 9.6], 'E19 · 7.96 m', amber, -42)
        s.label([-16.1, -6.65, 5], 'P10 · Bearing', green, 55)
        s.label([15.14, 0, 9.55], 'East transfer ↗', blue, -38, 'study=east')
        center = [-2, -1, 4.5]
        span = 64
      } else if (view === 'east') {
        center = [15, 0, 9]
        span = 26
        subtitle = 'L03 · Offset support'
        sections.push(
          <>
            {pair('Upper post', 'C14', 'Collectors', refined ? 2 : 0)}
            {rows({
              'Radial girder': 'L02-B01',
              'North bearing': 'L02-C14',
              'South bearing': 'L02-C26',
            })}
            {note(
              'L03-C14 has no post on the same axis below. The trial links its landing to two existing column heads.',
            )}
            {note('Load sharing, continuity and connection depths require analysis.', true)}
          </>,
        )
        for (const [k, v] of [
          ['L03-C14', 'P01 · Offset'],
          ['L02-C14', 'P02'],
          ['L02-C26', 'P16'],
        ]) {
          const q = report.supports.find((v) => v.id === k)!
          s.label([...q.at, 9.5], v, k === 'L03-C14' ? amber : green)
        }
      } else if (view === 'roots') {
        subtitle = 'Tree protection · Concept'
        center = [0, 0, 0]
        span = 61
        s.line(
          Array.from({ length: 81 }, (_, j) => [...polar(0, 0, 8, (Math.PI * j) / 40), 0] as XYZ),
          green,
          true,
        )
        for (const a of report.pads.filter((p) => p.gap < 0.3))
          s.ball([...a.at, -0.47], 0.18, amber)
        s.label([0, 8, 0], 'R 8.00 m')
        s.label([8.95, 0, 0], '0.20 m margin', amber)
        sections.push(
          <>
            {pair(
              'Root radius',
              '8.00 m',
              'Nearest pad',
              m(Math.min(...report.pads.map((p) => p.gap))),
            )}
            {rows({
              Footprints: report.pads.length,
              'At 9 m root radius': report.pads.filter((p) => p.gap < 1).length + ' conflicts',
              'Crown to shell': m(report.crownGap),
            })}
            {note(
              'The reserve is provisional. Check excavation and roots with field data. The crown gap uses a 16 m radius cylinder to +36 m against the D01 ellipsoid.',
              true,
            )}
          </>,
        )
      } else if (view === 'pit' || view === 'access') {
        const z =
          view === 'pit'
            ? report.spaces.find((q) => q.id === 'Pit')!
            : report.spaces[ix(report.spaces.length)]
        center = z.at
        span = view === 'pit' ? 10 : 9
        subtitle = z.name
        id += z.id
        s.box(z.at, z.size, z.angle, z.hits.length ? amber : blue, 0.35)
        s.label(z.at, z.id, z.hits.length ? amber : blue)
        if (view === 'access') {
          sections.push(
            <>
              {opts(
                'focus',
                'Inspection space',
                Object.fromEntries(report.spaces.map((a, k) => [k, a.id + ' · ' + a.name])),
                String(ix(report.spaces.length)),
              )}
              {nextPair(ix(report.spaces.length) + 1 + ' / ' + report.spaces.length)}
            </>,
          )
        }
        sections.push(
          <>
            {pair(
              'Reservations',
              report.spaces.length,
              'Review',
              report.spaces.filter((a) => a.hits.length).length,
            )}
            {rows({
              'Width × depth':
                z.size
                  .slice(0, 2)
                  .map((t) => num(t, 2))
                  .join(' × ') + ' m',
              Height: m(z.size[2]),
              Level: plates[z.floor].id,
            })}
            {note(
              z.hits.length
                ? 'Review overlap with ' + z.hits.join(', ')
                : 'Clear of tested solids and plan footprints. Check actual equipment and removal paths.',
              !!z.hits.length,
            )}
            {note(
              'The pit trial lowers the core base to −2.09 m and splits the ground tie around an opening. Lift travel ends at L03. Roof access remains by stairs.',
            )}
          </>,
        )
      } else {
        subtitle = 'West and east basins'
        center = [0, -16, 4]
        span = 64
        for (const b of report.overhangs) {
          const n = s.add(
            new T.CylinderGeometry(b.radius, b.radius, 0.18, 64).rotateX(Math.PI / 2),
            blue,
            0.62,
          )
          n.position.set(...b.center, -0.1)
          s.label([...b.center, 0], b.id + ' · ' + m(b.overlap), blue, 36)
        }
        sections.push(
          <>
            {report.overhangs.map((b, index) => (
              <Fragment key={index}>
                {pair(b.id + ' overlap', m(b.overlap), 'Beam soffit', m(b.soffit))}
              </Fragment>
            ))}
            {note(
              'Horizontal circle overlap and nominal soffit above the rim. Coordinate supports, weather protection, drainage and the clear approach.',
            )}
          </>,
        )
      }
    } else if (mode === 'routes') {
      const groups = {
        Frame: 'Frame contacts',
        Services: 'Service pairs',
        Opening: 'Slab openings',
        Junction: 'Branch junctions',
        All: 'All routes',
      }
      const list =
        state.filter === 'All'
          ? report.runs.map((r) => ({
              route: r.id,
              target: '',
              at: r.pts[0],
              gap: 0,
              fitting: false,
            }))
          : base.findings.filter((f) => f.type === state.filter)
      const k = ix(list.length),
        a = list[k],
        r = report.runs.find((v) => v.id === a.route)!
      const now = report.findings.find(
        (f) => f.route === a.route && f.target === a.target && f.type === state.filter,
      )
      const target = report.runs.find((v) => v.id === a.target)
      frame('routes', refined, a.target, '')
      for (const run of report.runs) {
        const hot = run === r || run === target
        if (!hot && state.scope === 'detail') continue
        const color =
          run === target
            ? amber
            : run === r
              ? blue
              : run.system === 'rainwater'
                ? 0x8bb6b1
                : 0x74978e
        s.pipe(run.pts, run.radius, color, hot ? 1 : 0.24)
        if (hot && state.scope === 'all') s.line(run.pts, color)
        if (hot) for (const q of spans(run)) if (q.fitting) s.ball(q.a.toArray(), q.r, color)
      }
      const loc = now?.at ?? a.at
      s.label(loc, r.id + ' · ' + (a.target || r.system), now ? amber : green)
      if (now) s.ball(loc, 0.18, amber)
      if (state.scope === 'detail') {
        center = loc
        span = 8
        id += state.filter + k
      }
      title = 'Services & openings'
      subtitle = r.source + ' → ' + r.end
      const total = (t: string) => report.findings.filter((v) => v.type === t).length
      sections.push(
        <>
          {version}
          {pair('Frame contacts', total('Frame'), 'Service pairs', total('Services'))}
          {opts('filter', 'Inspect', groups, state.filter)}
          {opts(
            'focus',
            'Route / target',
            Object.fromEntries(
              list.map((a, j) => [j, a.route + ' · ' + (a.target || report.runs[j].source)]),
            ),
            String(k),
          )}
          {nextPair(k + 1 + ' / ' + list.length)}
          {bar({ all: 'Full model', detail: 'Close-up' }, state.scope, 'scope=')}
          {rows({
            System: r.system,
            'Outside with wrap': Math.round(2000 * r.radius) + ' mm',
            Openings: total('Opening'),
            Junctions: total('Junction'),
            Slots: report.slots.length,
          })}
          {note(
            now
              ? 'Review ' + now.target + ' at ' + now.at.map((v) => num(v, 2)).join(', ') + ' m.'
              : state.filter === 'All'
                ? r.source + ' → ' + r.end
                : 'This pair clears the revised envelope.',
            !!now,
          )}
          {note(
            'Provisional sizes include insulation and elbow allowances. The CSV separates penetrations, junctions and access checks.',
          )}
        </>,
      )
    } else if (mode === 'use') {
      const d = +state.diam
      const run = crowd(i, state.layout as LayoutId, d)
      const z = run.zones[ix(run.zones.length)]
      title = 'Occupancy'
      subtitle = p.id + ' · ' + z.title
      id += i
      s.building(i)
      center = [...(p.center as [number, number]), p.z]
      span = p.radius * 3.1
      for (const o of run.seats) {
        const hit = run.conflicts.includes(o)
        const ink = hit ? amber : green
        s.box(
          [o.x, o.y, p.z + 0.77],
          [o.dx * 2, o.dy * 2, 0.06],
          Math.atan2(o.sin, o.cos),
          ink,
          0.43,
        )
        s.ball([o.x, o.y, p.z + 1.18], 0.14, ink)
        s.box([o.x, o.y, p.z + 0.88], [0.42, 0.26, 0.43], Math.atan2(o.sin, o.cos), 0xdedcd1)
      }
      for (const o of run.moving) {
        s.box([o.x, o.y, p.z + 0.53], [o.dx * 2, o.dy * 2, 1.02], 0, amber)
        s.ball([o.x, o.y, p.z + 1.23], 0.15, amber)
      }
      for (const a of z.alternatives)
        if (a.ok) {
          const line = a.line.map(([x, y]): XYZ => [x, y, p.z + 0.1])
          s.line(line, a === z.best ? green : blue, a !== z.best)
          s.label(line[0], a.name, a === z.best ? green : blue)
        }
      s.label([...z.at, p.z], z.best ? 'Destination' : 'Review', z.best ? green : amber)
      sections.push(
        <>
          {levels}
          {opts('layout', 'Furnished layout', layouts, state.layout)}
          {bar({ '0.5': 'Walk · 0.50 m', '0.9': 'Roll · 0.90 m' }, state.diam, 'diam=')}
          {pair('Reachable', run.clear + ' / ' + run.zones.length, 'Clear paths', run.alternatives)}
          {opts(
            'focus',
            'Destination',
            Object.fromEntries(run.zones.map((z, k) => [k, (z.best ? '' : '! ') + z.title])),
            String(ix(run.zones.length)),
          )}
          {rows({
            'Seats in use': run.seats.length,
            'Footprint overlaps': run.conflicts.length,
            ...Object.fromEntries(
              z.alternatives.map((a) => [a.name, a.ok ? m(a.length) : 'Blocked']),
            ),
            ...Object.fromEntries(run.gates.map((g) => [g.id + ' clear segment', m(g.residual)])),
          })}
          {note(
            run.restricted
              ? 'Roof by stairs only.'
              : !z.best
                ? 'No tested approach for this layout. Compare Staged arrival or Unoccupied.'
                : 'Green shows the shorter clear path. Amber marks overlapping seat envelopes or temporary obstructions. Doors are open.',
            !z.best,
          )}
        </>,
      )
      rail = nextPair('Destination ' + (ix(run.zones.length) + 1) + ' of ' + run.zones.length)
      filename = 'P03.16-Occupancy'
      download = () => occupancyCSV(plates.map((_, j) => crowd(j, state.layout as LayoutId, d)))
    } else {
      s.building()
      center = [0, 0, 12]
      span = 74
      if (mode === 'year') {
        const closed = state.shell === 'closed'
        const a = year(true, closed),
          b = year(false, closed),
          t = a.total,
          j = +state.month
        const q = a.monthly[j]
        title = 'Annual performance'
        subtitle = 'Manaus · 2024'
        const mx = Math.max(...b.monthly.map((v) => v.grid), ...a.monthly.map((v) => v.grid))
        sections.push(
          <>
            {bar({ open: 'Vented D01', closed: 'Closed sector' }, state.shell, 'shell=')}
            {pair('Auto · grid', mwh(t.grid), 'Fixed · grid', mwh(b.total.grid))}
            {eyebrow('Monthly imports · MWh')}
            <div className="co-chart">
              {months.map((mo, i) => (
                <StudyButton
                  key={i}
                  review
                  className="co-col"
                  command={`month=${i}`}
                  aria-label={`${new Date(2024, i, 1).toLocaleString('en', { month: 'long' })} · ${mwh(a.monthly[i].grid)} / ${mwh(b.monthly[i].grid)}`}
                  aria-pressed={i === j}
                  title={`${mo} · ${mwh(a.monthly[i].grid)} / ${mwh(b.monthly[i].grid)}`}
                >
                  <i style={{ height: `${(80 * a.monthly[i].grid) / mx}%` }}></i>
                  <i style={{ height: `${(80 * b.monthly[i].grid) / mx}%` }}></i>
                  <small>{mo[0]}</small>
                </StudyButton>
              ))}
            </div>
            {note('Green · automatic   /   Grey · fixed')}
            {opts('month', 'Month', Object.fromEntries(months.map((m, k) => [k, m])), state.month)}
            {rows({
              'Grid · auto': mwh(q.grid),
              'Grid · fixed': mwh(b.monthly[j].grid),
              PV: mwh(q.pv),
              Cooling: mwh(q.cooling),
              Peak: num(q.peak) + ' kW',
              'Any floor >28°C': num(q.hot) + ' h',
              'Bright outdoor hours': q.daylight,
              Rain: num(q.rain) + ' mm',
              Harvest: num(q.harvest) + ' m³',
              'Local excess': num(q.excess) + ' m³',
              'Filled gaps': q.gaps + ' h',
            })}
            {note(
              'INMET A101 · 8,702 observations, 82 hours filled from the nearest matching hour. Regional screening only. The closed comparison collects one 12° sector.',
            )}
          </>,
        )
        s.label([1, 1, 32], num(t.rain, 0) + ' mm / year', blue)
        s.label([15, 1, 9], mwh(t.cooling) + ' cooling')
        s.label([-16, -6, 0], num(t.excess, 0) + ' m³ excess', amber, 36)
        filename = 'P03.17-Annual'
        download = () => yearCSV([a, b])
      } else {
        filename = 'P03.18-Review'
        title = 'Building review'
        subtitle = requireFacilityIdentity('B01').referenceCode + ' · P03.18'
        const summary = {
          'Planter area': num(report.planting.reduce((a, b) => a + b.area, 0)) + ' m²',
          'Wet medium trial': num(report.planting.reduce((a, b) => a + b.wetMass, 0)) + ' t',
          Lift: 'L00 – L03',
          Roof: 'Stairs only',
          'Slab details': 16,
          'Emergency outfall': 'Open',
        }
        sections.push(
          <>
            {pair('Column segments', report.supports.length, 'Reservations', report.spaces.length)}
            {rows(summary)}
          </>,
        )
        download = () =>
          csv([
            ['P03.18', refined ? 'Refined' : 'P03.14'],
            ['Column segments', report.supports.length],
            ['Reservations', report.spaces.length],
            ...Object.entries(summary),
          ])
        sections.push(
          <>
            {note(
              'Review the trial structure and services together. The planting estimate uses 0.35 m depth and 1.8 t/m³ saturated medium. Occupancy and equipment loads remain separate.',
            )}
            {note(
              'Unresolved matters include support design, access, shell ventilation, soil, root extent and emergency overflow.',
              true,
            )}
            <div className="co-links">
              <ViewLink view="safety">Safety ↗</ViewLink>
              <ViewLink view="electrical">Electrical ↗</ViewLink>
              <ViewLink view="stormwater">Stormwater ↗</ViewLink>
              <ViewLink view="campus-review">Campus ↗</ViewLink>
            </div>
          </>,
        )
        s.label([0, 1, 35], 'Central tree')
        s.label([-17, -8, 9.5], 'L02 · Transfer', amber)
        s.label([0, -22, 0], 'E01 · Arrival', blue, 36)
      }
    }
    s.present(id, center, span)
    return { title, subtitle, rail, panel: Children.toArray(sections), filename, download }
  }
  return {
    input,
    cmd,
    render,
    dispose() {
      for (const p of parts.flat()) if (p.owned) p.geometry.dispose()
      for (const b of braces) b.geometry.dispose()
    },
  }
}
