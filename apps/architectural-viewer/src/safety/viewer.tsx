import { StudyBoard, StudyStage, StudyButton } from '@/components/Study'
import { Children, type ReactNode, Fragment } from 'react'
import { Panel, Control, type Controls, NativeSelect, Readout } from '@/components/Controls'
import {
  CircleCheck,
  ShieldCheck,
  Accessibility,
  Route,
  Footprints,
  Eye,
  EyeOff,
  Map,
  Box,
  Focus,
  TriangleAlert,
  Download,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { plates, type Point } from '@aesircodeworks/eco-campus/core'
import { floors, stairRadius, rise } from '@aesircodeworks/eco-campus/spatial'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import { length, gates, probes, type Gate, type Course } from '@aesircodeworks/eco-campus/safety'
import { safetyScene, type View } from './scene'
const glyph = (Icon: LucideIcon) => <Icon />
const metres = (d: number) => d.toFixed(2) + ' m'
const button = (key: string, name: ReactNode, active = false) => (
  <StudyButton command={key} aria-pressed={active}>
    {name}
  </StudyButton>
)
const tool = (id: string, i: LucideIcon, name: string) => (
  <StudyButton id={id} command={id} title={name} aria-label={name}>
    {glyph(i)}
  </StudyButton>
)
const item = (key: string, label: string, value: string, active = false) =>
  button(
    key,
    <>
      <span>{label}</span>
      <b>{value}</b>
      <ChevronRight />
    </>,
    active,
  )
const note = (title: string, body: string) => (
  <div className="sp-note">
    <TriangleAlert />
    <div>
      <strong>{title}</strong>
      {body}
    </div>
  </div>
)
const metric = (name: string, value: string) => (
  <div>
    <small>{name}</small>
    <strong>{value}</strong>
  </div>
)
const heading = (id: string) => <span className="sp-eyebrow">{id}</span>
const sub = (s: string) => <p className="sp-sub">{s}</p>

export function SafetyStudy({ children }: { children: ReactNode; view: string }) {
  return (
    <>
      <StudyBoard
        title="Safety"
        icon={ShieldCheck}
        action={<StudyButton command="flags" id="spFlags" />}
        footer={
          <>
            <span>Study · Open doors assumed</span>
            <StudyButton
              command="export"
              title="Download the full register for both available stairs"
            >
              <Download /> CSV
            </StudyButton>
          </>
        }
      />
      <StudyStage canvas={children} fit="reset" label="Model and overlay">
        <div
          id="spFloors"
          className="sp-float max-[350px]:left-[45%] [&_button]:min-h-[44px] md:[&_button]:min-h-[36px]"
          role="group"
          aria-label="Select origin floor"
        >
          <Readout name="spFloors" />
        </div>
        <Panel id="spLegend">
          <Readout name="spLegend" />
        </Panel>
      </StudyStage>
    </>
  )
}
export function safetyViewer(ui: Controls, canvas: HTMLCanvasElement, viewer: HTMLElement) {
  const get = (id: string) => document.getElementById('sp' + id)!
  const stage = get('Stage'),
    hud = get('Hud'),
    panel = get('Panel')

  const scene = safetyScene(ui, canvas, stage, hud)
  const { levels, evacuation, access, flights } = scene.review
  let mode: View['mode'] = 'evacuation',
    floor = 3,
    selected = levels[3].zones[0].zone.id,
    gate: Gate = 'E01',
    detail = '',
    segment = 0,
    visible = true,
    plan = false,
    flags = false
  let branch: 'east' | 'west' | 'assist' = 'west',
    side: 'east' | 'west' = 'west',
    cut = 0
  let closure = 'none'
  function choice(id: string, name: string, active: boolean, blocked = false) {
    return blocked ? <Control disabled>{name}</Control> : button(id, name, active)
  }
  const doorName = (id: string) =>
    entrances.find((d) => d.id === id)?.name ??
    levels.flatMap((l) => l.zones).find((z) => 'door:' + z.zone.id === id)?.zone.title ??
    id
  const issues = levels.flatMap((l) => [
    ...l.zones
      .filter((z) => !z.turn.fits)
      .map(({ zone, turn }) => ({
        floor: l.floor,
        id: zone.id,
        name: zone.title,
        value: 'Ø ' + metres(turn.diameter),
      })),
    ...l.doors
      .filter((d) => !d.fits)
      .map(({ portal: p }) => ({ floor: l.floor, id: p.id, name: doorName(p.id), value: p.id })),
    ...(l.board && (!l.board.fits || !l.board.turn.fits)
      ? [{ floor: l.floor, id: 'lift', name: 'Lift lobby', value: 'Check' }]
      : []),
  ])
  const corrections = levels.flatMap((l) => [
    ...l.zones
      .filter((z) =>
        ['East terrace', 'Materials', 'Archive', 'Studio storage', 'Records storage'].includes(
          z.zone.title,
        ),
      )
      .map(({ zone, turn }) => ({
        floor: l.floor,
        id: zone.id,
        name: zone.title,
        value: 'Ø ' + metres(turn.diameter),
      })),
    ...l.doors
      .filter((d) => d.portal.id === 'D21')
      .map((d) => ({
        floor: l.floor,
        id: d.portal.id,
        name: 'Northwest terrace',
        value: d.fits ? '2 / 2' : 'Review',
      })),
  ])
  const findings = issues.length ? issues : corrections
  function draw(reset = false, focus = false) {
    const previous = document.activeElement as HTMLElement
    const key = previous?.dataset?.do
    const l = levels[floor],
      current = l.zones.find((z) => z.zone.id === selected) ?? l.zones[0]
    const zone = current.zone
    selected = zone.id
    const exiting = mode === 'evacuation',
      stairs = mode === 'stairs'
    const exit = evacuation(zone, gate),
      arrival = access(zone, gate)
    const courses = exiting ? exit.courses : arrival.courses
    const stranded = !!floor && exiting && closure === 'both'
    const westRoute =
      !stranded && exiting && floor > 0 && branch === 'west' ? scene.review.westExit(zone) : null
    const assistance =
      !stranded && exiting && floor > 0 && branch === 'assist' ? l.toBay(zone, side) : null
    const course =
      stranded || stairs || detail || westRoute || assistance ? undefined : courses[segment]
    const shown = course?.floor ?? floor
    const ft = flights[Math.min(floor, flights.length - 1)]
    const modeButton = (id: string, i: LucideIcon, name: string) =>
      button(
        id,
        <>
          {glyph(i)}
          {name}
        </>,
        mode === id && !flags,
      )
    ui.content(
      'studyTabs',
      <>
        {modeButton('evacuation', Route, 'Evacuation')}
        {modeButton('access', Accessibility, 'Access')}
        {modeButton('stairs', Footprints, 'Stairs')}
      </>,
    )
    ui.content(
      'spFlags',
      issues.length ? (
        <>
          <TriangleAlert />
          {issues.length} flags
        </>
      ) : (
        <>
          <CircleCheck />6 resolved
        </>
      ),
    )
    get('Flags').classList.toggle('resolved', !issues.length)
    ui.pressed('spFlags', flags)
    ui.content(
      'spCamera',
      <>
        {button(
          'orbit',
          <>
            <Box />
            3D
          </>,
          !plan,
        )}
        {button(
          'plan',
          <>
            <Map />
            Plan
          </>,
          plan,
        )}
        <i></i>
        {tool('layer', visible ? Eye : EyeOff, visible ? 'Hide overlay' : 'Show overlay')}
      </>,
    )
    ui.pressed('layer', visible)
    ui.content(
      'spFloors',
      (stairs ? plates.slice(0, -1) : plates).map((p, i) => (
        <Fragment key={i}>
          {button('level-' + i, p.id + (stairs ? ' ↑' : ''), shown === i)}
        </Fragment>
      )),
    )
    ui.content('spCode', 'B01  /  ' + plates[shown].id + '   +' + metres(plates[shown].z))
    ui.content('spName', stairs ? 'Stair to ' + plates[shown + 1].id : floors[shown].name)
    ui.content(
      'spLegend',
      stranded ? (
        'Both stairs unavailable'
      ) : !visible ? (
        'Overlay hidden'
      ) : exiting ? (
        assistance ? (
          <>
            <i className="blue"></i>Assisted approach
          </>
        ) : westRoute ? (
          <>
            <i></i>Bridge <i className="caution"></i>Descent
          </>
        ) : (
          <>
            <i></i>Exit route <i className="caution"></i>East stair
          </>
        )
      ) : stairs ? (
        <>
          <i></i>Headroom samples
        </>
      ) : (
        <>
          <i className="blue"></i>Access <i className="caution"></i>Review
        </>
      ),
    )
    const onRoof = !l.board
    const roof = note(
      'Stairs only above L03',
      'The lift ends at L03. No step-free roof route. Both assistance bays require staff support. Keep research visits available on L00.',
    )
    const target =
      detail === 'lift' ? l.board?.portal : l.doors.find((d) => d.portal.id === detail)?.portal
    const checks = l.doors.find((d) => d.portal.id === detail)
    const sections: ReactNode[] = []
    if (flags) {
      sections.push(
        <>
          {heading('Access review')}
          <h3>{issues.length ? 'Clearance flags' : 'Six changes verified'}</h3>
          {sub(
            'Select a location to inspect its turn or approach. All 70 original viewpoints remain in place.',
          )}
          <div className="sp-list">
            {findings.map((a, i) => (
              <Fragment key={i}>
                {item('issue-' + i, plates[a.floor].id + ' · ' + a.name, a.value)}
              </Fragment>
            ))}
          </div>
          {sub(
            'Materials and Archive use adjacent turning pads, 0.48 m north of the viewpoints. The connecting paths are checked separately.',
          )}
          {note(
            'Review still open',
            'The new west stair and assistance bays need fire, structural and operational review.',
          )}
          {button('back', 'Back to study')}
        </>,
      )
    } else if (stairs) {
      const passed = ft.samples.filter((p) => p.fits).length
      sections.push(
        <>
          {heading('East stair · ' + plates[floor].id + ' → ' + plates[floor + 1].id)}
          <h3>
            {ft.risers} risers · {rise.toFixed(2)} m rise
          </h3>
          <div className="sp-metrics">
            {metric('Between grips', metres(ft.width))}
            {metric('Landing arc', metres(ft.landing))}
          </div>
          <dl>
            {[
              ['Riser', Math.round(ft.riser * 1000) + ' mm'],
              ['Going · centre', metres(ft.going)],
              ['Handrail axis', metres(ft.rail.handrail)],
              ['Guard cap axis', metres(ft.rail.cap)],
              ['Headroom · ' + metres(probes.headroom), passed + ' / ' + ft.samples.length],
              [
                'Foot / head turns',
                [l.landings.at(-1)!, levels[floor + 1].landings[0]]
                  .map((t) => (t.fits ? 'Fits' : 'Check'))
                  .join(' / '),
              ],
            ].map(([k, v], index) => (
              <div key={index}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {sub(
            'Three radial tracks, three samples per tread. Heights follow the pitch line. The landing arc is measured at the centreline.',
          )}
          {note(
            'Capacity unresolved',
            'Check occupancy, edge headroom, rail returns, post fixings and guard loads. The landing arc is shorter than the clear flight width.',
          )}
          {floor === 3 ? roof : ''}
        </>,
      )
    } else {
      sections.push(
        <>
          <label htmlFor="spZone">
            {exiting ? 'Start' : 'Destination'} · {l.plate.id}
          </label>
          <div className="sp-select">
            <NativeSelect id="spZone" value={selected}>
              {l.zones.map(({ zone: z }, index) => (
                <option key={index} value={z.id}>
                  {z.title}
                </option>
              ))}
            </NativeSelect>
            {tool('focus', Focus, 'Focus on destination')}
          </div>
        </>,
      )
      if (exiting && floor) {
        sections.push(
          <>
            <label htmlFor="spClosure">Stair availability</label>
            <NativeSelect id="spClosure" value={closure}>
              {[
                ['none', 'Both available'],
                ['east', 'East unavailable'],
                ['west', 'West unavailable'],
                ['both', 'Both unavailable'],
              ].map(([value, title], index) => (
                <option key={index} value={value}>
                  {title}
                </option>
              ))}
            </NativeSelect>
          </>,
        )
        if (!stranded)
          sections.push(
            <div className="sp-gates">
              {choice('east', 'East stair', branch === 'east', closure === 'east')}
              {choice('west', 'West stair', branch === 'west', closure === 'west')}
              {button('assist', 'Assisted', branch === 'assist')}
            </div>,
          )
      }
      if (!stranded && !assistance && !westRoute && (exiting || !onRoof)) {
        sections.push(
          <>
            {heading(exiting ? 'Exit threshold' : 'MP-X02 approach')}
            <div className="sp-gates">
              {gates.map((g) => (
                <Fragment key={g}>
                  {button(g, g + (g === 'E01' ? ' · South' : ' · North'), gate === g)}
                </Fragment>
              ))}
            </div>
          </>,
        )
      }
      if (stranded)
        sections.push(
          note(
            'No modelled descent',
            'Neither stair is available. No alternative through the passenger lift is assumed. A waiting bay cannot substitute for a usable escape route.',
          ),
        )
      else if (assistance) {
        sections.push(
          <>
            {heading('Waiting bay · ' + l.plate.id)}
            <div className="sp-gates">
              {choice('bay-east', 'East gallery', side === 'east', closure === 'east')}
              {choice('bay-west', 'West lobby', side === 'west', closure === 'west')}
            </div>
          </>,
        )
        sections.push(
          <div className="sp-metrics">
            {metric(
              'To turning pad',
              assistance.distance === null ? 'Blocked' : metres(assistance.distance),
            )}
            {metric('Bay footprint', '1.2 × 0.8 m')}
          </div>,
        )
        sections.push(
          <div className="sp-list">
            {item('bay', side === 'west' ? 'West call point' : 'East call point', 'Inspect')}
            {item('overview', 'Route overview', l.plate.id)}
          </div>,
        )
        sections.push(
          sub(
            'The blue path ends at the 1.50 m turning pad. The dashed line marks the transfer to the reserved bay, clear of stair traffic.',
          ),
        )
        sections.push(
          note(
            'Assistance plan · concept',
            'A two-way call identifies the floor and bay. The duty lead confirms contact, assigns a trained team and tracks the person through handover and accountability. No live calls or lift evacuation.',
          ),
        )
        sections.push(
          sub(
            'Verify smoke protection, communication backup, staffing, equipment and accessible transfer arrangements before use.',
          ),
        )
        if (onRoof) sections.push(roof)
      } else if (westRoute) {
        sections.push(
          <div className="sp-metrics" aria-live="polite">
            {metric(
              'Route estimate',
              westRoute.distance === null ? 'Blocked' : westRoute.distance.toFixed(1) + ' m',
            )}
            {metric('Stair descents', String(floor))}
          </div>,
        )
        sections.push(
          <>
            {heading('West tower · separate discharge')}
            <div className="sp-list">
              {item('overview', 'Approach & bridge', metres(length(westRoute.bridge)), cut === 0)}
              {westRoute.runs.map((run, j) => (
                <Fragment key={j}>
                  {item(
                    'run-' + (floor - j),
                    plates[floor - j].id +
                      ' → ' +
                      (floor - j === 1 ? 'P05 · grade' : plates[floor - j - 1].id),
                    metres(length(run)),
                    cut === floor - j,
                  )}
                </Fragment>
              ))}
            </div>
          </>,
        )
        sections.push(
          sub(
            'Select a descent for a section view. The switchback stair reaches P05 without entering the east stair, lift or ground lobby.',
          ),
        )
        sections.push(
          note(
            'Proposed route',
            'Verify enclosure, structural supports, capacity and onward passage from P05. The two stairs can share approach paths within the floor.',
          ),
        )
        if (onRoof) sections.push(roof)
      } else if (exiting) {
        sections.push(
          <div className="sp-metrics" aria-live="polite">
            {metric(
              'Route estimate',
              exit.distance === null ? 'Blocked' : exit.distance.toFixed(1) + ' m',
            )}
            {metric('Stair descents', String(floor))}
          </div>,
        )
        sections.push(sectionList(courses, segment, true))
        if (floor)
          sections.push(
            <div className="sp-list">
              {item(
                'flight',
                'Stairs · ' + floor + ' × ' + metres(ft.travel),
                (floor * ft.travel).toFixed(1) + ' m',
              )}
            </div>,
          )
        sections.push(
          sub(
            (floor ? 'Select each floor to trace the descent. ' : '') +
              'Distance ends at the ground threshold. The dashed approach lies beyond it.',
          ),
        )
        sections.push(
          note(
            floor ? 'East descent · no lift' : 'Two ground entrances',
            'E01 and E08 share the east descent. The west stair has a separate discharge to P05. Check door operation and onward passage.',
          ),
        )
        if (onRoof) sections.push(roof)
      } else {
        const turn = current.turn
        if (onRoof) sections.push(roof)
        else {
          sections.push(
            sub(
              (gate === 'E01' ? 'Visitor walk' : 'Resident lane · check apron transfer') +
                ' · ' +
                (arrival.connected ? '0.90 m interior path connected' : 'Path interrupted') +
                '. ' +
                (floor ? 'Lift for routine access only.' : 'Dashed approach shown for context.'),
            ),
          )
          sections.push(sectionList(courses, segment, false))
        }
        sections.push(
          <div className="sp-list">
            {item('turn', 'Turn · Ø 1.50 m', metres(turn.diameter), !detail && shown === floor)}
            {l.board
              ? item('lift', 'Lift boarding', metres(l.board.portal.width), detail === 'lift')
              : ''}
          </div>,
        )
        if (l.doors.length) {
          sections.push(
            <>
              <label htmlFor="spDoor">Door approach</label>
              <NativeSelect id="spDoor" value={detail}>
                <option value="">Choose an opening</option>
                {l.doors.map(({ portal: p, fits }, index) => (
                  <option key={index} value={p.id}>
                    {fits ? '' : '⚠ '}
                    {doorName(p.id)} · {metres(p.width)}
                  </option>
                ))}
              </NativeSelect>
            </>,
          )
        }
        if (detail === 'lift' && l.board) {
          const b = l.board
          sections.push(
            sub(
              'Lobby turn Ø ' +
                metres(b.turn.diameter) +
                ' · ' +
                (b.turn.fits ? 'fits' : 'check') +
                '. Aligned car and open landing · ' +
                (b.fits ? 'straight boarding fits' : 'check boarding') +
                '. Platform ' +
                b.platform.x.toFixed(2) +
                ' × ' +
                metres(b.platform.y) +
                '. Check sill gap, levelling and reverse exit.',
            ),
          )
        } else if (checks) {
          const count = checks.patches.filter((p) => p.fits).length
          sections.push(
            sub(
              'Open width ' +
                metres(checks.portal.width) +
                ' · ' +
                count +
                ' of 2 sides fit the ' +
                probes.width.toFixed(2) +
                ' × ' +
                metres(probes.depth) +
                ' footprint.',
            ),
          )
          if (!checks.fits)
            sections.push(
              note(
                'Approach conflict',
                'The amber footprint overlaps ' +
                  checks.patches.find((p) => !p.fits)?.obstacle +
                  '.',
              ),
            )
        } else if (turn.center !== zone.eye && turn.fits)
          sections.push(
            sub(
              'Shelf shortened and shifted south. A checked 0.48 m link connects the original viewpoint (Ø ' +
                metres(current.atEye.diameter) +
                ') to the full turning pad to its north.',
            ),
          )
        else if (!turn.fits)
          sections.push(
            note(
              'Turning conflict',
              'The 1.50 m circle overlaps ' +
                turn.obstacle +
                '. Review the turning position or move the obstruction.',
            ),
          )
        else
          sections.push(
            sub(
              'Blue circles show 1.50 m turns. Rectangles test straight approaches. Amber marks a conflict at the sampled position.',
            ),
          )
      }
    }
    ui.content('spPanel', Children.toArray(sections))
    if (reset || focus) {
      panel.scrollTop = 0
      viewer.querySelector('.sp-board')!.scrollTop = 0
    }
    const focusPoint: Point = stairs
      ? [stairRadius, 1.6]
      : target
        ? [target.center.x, target.center.y]
        : zone.eye
    const v: View = {
      stranded,
      mode,
      floor: shown,
      gate,
      course,
      selected,
      detail,
      visible,
      westRoute,
      assistance,
      cut: westRoute ? cut : 0,
    }
    const wide = westRoute || assistance?.side === 'west'
    const targetPoint: Point = focus
      ? assistance
        ? assistance.bay
        : focusPoint
      : wide
        ? [-10, 2]
        : [0, 0]
    scene.show(
      v,
      focus || reset ? targetPoint : undefined,
      focus ? (stairs ? 3.1 : 6) : wide ? 0.78 : 1,
    )
    if (key)
      viewer.querySelector<HTMLElement>('[data-do="' + key + '"]')?.focus({ preventScroll: true })
    else if (previous?.id === 'spDoor' || previous?.id === 'spZone')
      get(previous.id.slice(2)).focus({ preventScroll: true })
  }
  function sectionList(courses: Course[], active: number, down: boolean) {
    return (
      <div className="sp-list">
        {courses.map((c, i) => (
          <Fragment key={i}>
            {item(
              'part-' + i,
              plates[c.floor].id +
                ' · ' +
                (down ? c.to : c.from + ' → ' + (c.to === 'Lift lobby' ? 'Lift' : c.to)),
              c.leg.why ? 'Blocked' : c.leg.length.toFixed(1) + ' m',
              i === active && !detail,
            )}
          </Fragment>
        ))}
      </div>
    )
  }
  function select(f: number, id = '') {
    cut = 0
    floor = mode === 'stairs' ? Math.min(f, flights.length - 1) : f
    selected = id || levels[floor].zones[0].zone.id
    detail = ''
    segment = mode === 'access' && floor > 0 && levels[floor].board ? 1 : 0
    flags = false
  }
  function inspect(id: string) {
    mode = 'access'
    const z = levels[floor].zones.find((z) => z.zone.id === id)
    if (z) selected = id
    detail = z ? '' : id
    segment = floor && levels[floor].board ? 1 : 0
    flags = false
    visible = true
    draw(false, true)
  }
  ui.change('spClosure', (value) => {
    closure = value
    if (closure === branch) branch = closure === 'west' ? 'east' : 'west'
    if (closure === side) side = closure === 'west' ? 'east' : 'west'
    segment = 0
    cut = 0
    visible = true
    draw(true)
  })
  ui.change('spZone', (value) => {
    select(floor, value)
    draw(true)
  })
  ui.change('spDoor', (value) => {
    if (value) inspect(value)
    else {
      detail = ''
      draw(true)
    }
  })
  ui.actions.run = (command, marker) => {
    const pin = marker ? command : undefined
    if (pin === 'bay') return draw(false, true)
    if (pin === 'tower') {
      cut = floor
      return draw(true)
    }
    if (pin && pin !== 'stairs' && !pin.startsWith('gate-')) {
      const actual = access(levels[floor].zones.find((z) => z.zone.id === selected)!.zone, gate)
        .courses[segment]
      if (!detail && actual) floor = actual.floor
      return inspect(pin)
    }
    const a = pin ? pin.replace('gate-', '') : command
    if (a === 'export') return download()
    if (a === 'plus' || a === 'minus') return scene.zoom(a === 'plus' ? 1.33 : 0.75)
    if (a === 'reset' || a === 'overview') {
      cut = 0
      return draw(true)
    }
    if (a === 'bay') return draw(false, true)
    if (a === 'east' || a === 'west' || a === 'assist') {
      branch = a
      segment = 0
      cut = 0
      visible = true
      return draw(true)
    }
    if (a === 'bay-west' || a === 'bay-east') {
      side = a === 'bay-west' ? 'west' : 'east'
      return draw(true)
    }
    if (a.startsWith('run-')) {
      cut = Number(a.slice(4))
      return draw(true)
    }
    if (a === 'focus' || a === 'turn') {
      detail = ''
      cut = 0
      segment = mode === 'access' && floor && levels[floor].board ? 1 : 0
      return draw(false, true)
    }
    if (a === 'layer') {
      visible = !visible
      return draw()
    }
    if (a === 'plan' || a === 'orbit') {
      plan = a === 'plan'
      scene.orient(plan)
      return draw()
    }
    if (a === 'flags' || a === 'back') {
      flags = a === 'flags' && !flags
      return draw()
    }
    flags = false
    visible = true
    if (a.startsWith('issue-')) {
      const issue = findings[Number(a.slice(6))]
      mode = 'access'
      select(issue.floor)
      return inspect(issue.id)
    }
    if (a === 'lift') return inspect('lift')
    if (a === 'flight') {
      mode = 'stairs'
      select(Math.max(0, floor - segment - 1))
      return draw(false, true)
    }
    if (a === 'E01' || a === 'E08') {
      gate = a
      detail = ''
    }
    if (a.startsWith('level-')) {
      const refit =
        !!detail ||
        mode === 'stairs' ||
        !!cut ||
        (mode === 'evacuation' && (floor === 0 || a === 'level-0'))
      select(Number(a.slice(6)))
      return draw(refit, mode === 'stairs')
    }
    if (a.startsWith('part-')) {
      segment = Number(a.slice(5))
      detail = ''
    }
    if (a === 'stairs' || a === 'evacuation' || a === 'access') {
      mode = a
      select(floor, selected)
    }
    draw(true, mode === 'stairs')
  }
  function download() {
    const rows = [
      [
        'Level',
        'Point',
        'Gate',
        'Egress estimate m',
        'Horizontal legs m',
        'Stair descents',
        'Routine 0.90 m path',
        'Turn diameter m',
        '1.50 m turn',
        'Opening m',
        'Approach sides fitting',
        'Boarding',
        'Obstruction',
        'Turn offset m',
        'West stair to P05 m',
        'East assistance approach m',
        'West assistance approach m',
        'Original diameter m',
      ],
    ]
    for (const l of levels) {
      for (const { zone, turn, atEye } of l.zones)
        for (const g of gates) {
          const route = evacuation(zone, g)
          rows.push([
            l.plate.id,
            zone.title,
            g,
            route.distance?.toFixed(2) ?? 'Blocked',
            route.courses.map((c) => c.leg.length.toFixed(2)).join(' / '),
            String(l.floor),
            !l.board ? 'Stairs only' : access(zone, g).connected ? 'Connected' : 'Check',
            turn.diameter.toFixed(3),
            turn.fits ? 'Fits' : 'Review',
            '',
            '',
            '',
            turn.fits ? '' : turn.obstacle,
            length([zone.eye, turn.center]).toFixed(2),
            scene.review.westExit(zone)?.distance?.toFixed(2) ?? (l.floor ? 'Blocked' : ''),
            l.toBay(zone, 'east')?.distance?.toFixed(2) ?? (l.floor ? 'Blocked' : ''),
            l.toBay(zone, 'west')?.distance?.toFixed(2) ?? (l.floor ? 'Blocked' : ''),
            atEye.diameter.toFixed(3),
          ])
        }
      for (const d of l.doors)
        rows.push([
          l.plate.id,
          doorName(d.portal.id),
          d.portal.id,
          '',
          '',
          '',
          '',
          '',
          '',
          d.portal.width.toFixed(2),
          d.patches.filter((p) => p.fits).length + ' / 2',
          '',
          d.patches.find((p) => !p.fits)?.obstacle ?? '',
        ])
      const b = l.board
      if (b)
        rows.push([
          l.plate.id,
          'Lift lobby',
          '',
          '',
          '',
          '',
          '',
          b.turn.diameter.toFixed(3),
          b.turn.fits ? 'Fits' : 'Review',
          b.portal.width.toFixed(2),
          '',
          b.fits ? 'Aligned car fits' : 'Review',
          !b.turn.fits ? b.turn.obstacle : (b.outside.obstacle ?? ''),
        ])
    }
    for (const row of rows) while (row.length < rows[0].length) row.push('')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [
          rows
            .map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(','))
            .join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
    )
    a.download = 'EC-P03.12-Safety.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 15000)
  }
  draw(true)
  ui.show('loading', false)
  return scene.dispose
}
