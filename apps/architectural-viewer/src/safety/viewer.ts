import {
  CircleCheck,
  createElement,
  ArrowUpRight,
  ShieldCheck,
  Accessibility,
  Route,
  Footprints,
  Eye,
  EyeOff,
  Plus,
  Minus,
  Scan,
  Map,
  Box,
  Focus,
  TriangleAlert,
  Download,
  ChevronRight,
  type IconNode,
} from 'lucide'
import { plates, type Point } from '@aesircodeworks/eco-campus/core'
import { floors, stairRadius, rise } from '@aesircodeworks/eco-campus/spatial'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import { length, gates, probes, type Gate, type Course } from '@aesircodeworks/eco-campus/safety'
import { safetyScene, type View } from './scene'
import './safety.css'
const glyph = (icon: IconNode) => createElement(icon).outerHTML
const metres = (d: number) => d.toFixed(2) + ' m'
const button = (key: string, name: string, active = false) =>
  '<button data-do="' + key + '" aria-pressed="' + active + '">' + name + '</button>'
const tool = (id: string, i: IconNode, name: string) =>
  '<button data-do="' +
  id +
  '" title="' +
  name +
  '" aria-label="' +
  name +
  '">' +
  glyph(i) +
  '</button>'
const item = (key: string, label: string, value: string, active = false) =>
  button(key, '<span>' + label + '</span><b>' + value + '</b>' + glyph(ChevronRight), active)
const note = (title: string, body: string) =>
  '<div class="sp-note">' +
  glyph(TriangleAlert) +
  '<div><strong>' +
  title +
  '</strong>' +
  body +
  '</div></div>'
const metric = (name: string, value: string) =>
  '<div><small>' + name + '</small><strong>' + value + '</strong></div>'
const heading = (id: string) => '<span class="sp-eyebrow">' + id + '</span>'
const sub = (s: string) => '<p class="sp-sub">' + s + '</p>'

export function safetyViewer(canvas: HTMLCanvasElement, viewer: HTMLElement, loading: HTMLElement) {
  document.title = 'Eco Campus · P03.12 Safety'
  document.body.classList.add('sp-body')
  const header = document.querySelector('header')!
  const logo = header.querySelector('.mark')!.outerHTML
  header.innerHTML =
    '<a class="identity" href="#home" title="Home" aria-label="Eco Campus home">' +
    logo +
    '<h1>Eco Campus</h1><span class="revision">P03.12</span></a><div class="sp-links"><a href="#terrain">Site ' +
    glyph(ArrowUpRight) +
    '</a><a href="#electrical">Electrical ' +
    glyph(ArrowUpRight) +
    '</a><a href="#interior">Tree building ' +
    glyph(ArrowUpRight) +
    '</a></div>'
  viewer.dataset.mode = 'safety'
  viewer.setAttribute('aria-label', 'Tree building safety study')
  viewer.innerHTML = `
    <section class="sp-board" aria-label="Safety layer">
      <div class="sp-title">${glyph(ShieldCheck)}<h2>Safety</h2><button data-do="flags" id="spFlags"></button></div>
      <div class="sp-tabs" role="group" aria-label="Study"></div>
      <div id="spPanel"></div>
      <div class="sp-footer"><span>Study · Open doors assumed</span><button data-do="export" title="Download the full register for both available stairs">${glyph(Download)} CSV</button></div>
    </section>
    <section id="spStage" aria-label="Model and overlay">
      <div id="spHud"></div>
      <div class="sp-caption"><div id="spCode" class="sp-eyebrow"></div><strong id="spName"></strong></div>
      <div id="spCamera" class="sp-float"></div>
      <div id="spTools" class="sp-float">${tool('plus', Plus, 'Zoom in')}${tool('minus', Minus, 'Zoom out')}${tool('reset', Scan, 'Fit building')}</div>
      <div id="spFloors" class="sp-float" role="group" aria-label="Select origin floor"></div>
      <div id="spLegend"></div>
    </section>`
  const get = (id: string) => document.getElementById('sp' + id)!
  const stage = get('Stage'),
    hud = get('Hud'),
    panel = get('Panel')
  canvas.setAttribute(
    'aria-label',
    'White model. Drag to orbit, scroll to zoom. Use arrow keys to rotate and Home to fit.',
  )
  stage.prepend(canvas)
  viewer.append(loading)
  const scene = safetyScene(canvas, stage, hud)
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
    return blocked ? '<button disabled>' + name + '</button>' : button(id, name, active)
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
    const modeButton = (id: string, i: IconNode, name: string) =>
      button(id, glyph(i) + name, mode === id && !flags)
    viewer.querySelector('.sp-tabs')!.innerHTML =
      modeButton('evacuation', Route, 'Evacuation') +
      modeButton('access', Accessibility, 'Access') +
      modeButton('stairs', Footprints, 'Stairs')
    get('Flags').innerHTML = issues.length
      ? glyph(TriangleAlert) + issues.length + ' flags'
      : glyph(CircleCheck) + '6 resolved'
    get('Flags').classList.toggle('resolved', !issues.length)
    get('Flags').setAttribute('aria-pressed', String(flags))
    get('Camera').innerHTML =
      button('orbit', glyph(Box) + '3D', !plan) +
      button('plan', glyph(Map) + 'Plan', plan) +
      '<i></i>' +
      tool('layer', visible ? Eye : EyeOff, visible ? 'Hide overlay' : 'Show overlay')
    get('Camera').lastElementChild!.setAttribute('aria-pressed', String(visible))
    get('Floors').innerHTML = (stairs ? plates.slice(0, -1) : plates)
      .map((p, i) => button('level-' + i, p.id + (stairs ? ' ↑' : ''), shown === i))
      .join('')
    get('Code').textContent = 'B01  /  ' + plates[shown].id + '   +' + metres(plates[shown].z)
    get('Name').textContent = stairs ? 'Stair to ' + plates[shown + 1].id : floors[shown].name
    get('Legend').innerHTML = stranded
      ? 'Both stairs unavailable'
      : !visible
        ? 'Overlay hidden'
        : exiting
          ? assistance
            ? '<i class="blue"></i>Assisted approach'
            : westRoute
              ? '<i></i>Bridge <i class="caution"></i>Descent'
              : '<i></i>Exit route <i class="caution"></i>East stair'
          : stairs
            ? '<i></i>Headroom samples'
            : '<i class="blue"></i>Access <i class="caution"></i>Review'
    const onRoof = !l.board
    const roof = note(
      'Stairs only above L03',
      'The lift ends at L03. No step-free roof route. Both assistance bays require staff support. Keep research visits available on L00.',
    )
    const target =
      detail === 'lift' ? l.board?.portal : l.doors.find((d) => d.portal.id === detail)?.portal
    const checks = l.doors.find((d) => d.portal.id === detail)
    let html = ''
    if (flags) {
      html =
        heading('Access review') +
        '<h3>' +
        (issues.length ? 'Clearance flags' : 'Six changes verified') +
        '</h3>' +
        sub(
          'Select a location to inspect its turn or approach. All 70 original viewpoints remain in place.',
        ) +
        '<div class="sp-list">' +
        findings
          .map((a, i) => item('issue-' + i, plates[a.floor].id + ' · ' + a.name, a.value))
          .join('') +
        '</div>' +
        sub(
          'Materials and Archive use adjacent turning pads, 0.48 m north of the viewpoints. The connecting paths are checked separately.',
        ) +
        note(
          'Review still open',
          'The new west stair and assistance bays need fire, structural and operational review.',
        ) +
        button('back', 'Back to study')
    } else if (stairs) {
      const passed = ft.samples.filter((p) => p.fits).length
      html =
        heading('East stair · ' + plates[floor].id + ' → ' + plates[floor + 1].id) +
        '<h3>' +
        ft.risers +
        ' risers · ' +
        rise.toFixed(2) +
        ' m rise</h3>' +
        '<div class="sp-metrics">' +
        metric('Between grips', metres(ft.width)) +
        metric('Landing arc', metres(ft.landing)) +
        '</div>' +
        '<dl>' +
        [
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
        ]
          .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>')
          .join('') +
        '</dl>' +
        sub(
          'Three radial tracks, three samples per tread. Heights follow the pitch line. The landing arc is measured at the centreline.',
        ) +
        note(
          'Capacity unresolved',
          'Check occupancy, edge headroom, rail returns, post fixings and guard loads. The landing arc is shorter than the clear flight width.',
        ) +
        (floor === 3 ? roof : '')
    } else {
      html =
        '<label for="spZone">' +
        (exiting ? 'Start' : 'Destination') +
        ' · ' +
        l.plate.id +
        '</label><div class="sp-select"><select id="spZone">' +
        l.zones
          .map(
            ({ zone: z }) =>
              '<option value="' +
              z.id +
              '" ' +
              (selected === z.id ? 'selected' : '') +
              '>' +
              z.title +
              '</option>',
          )
          .join('') +
        '</select>' +
        tool('focus', Focus, 'Focus on destination') +
        '</div>'
      if (exiting && floor) {
        html +=
          '<label for="spClosure">Stair availability</label><select id="spClosure">' +
          [
            ['none', 'Both available'],
            ['east', 'East unavailable'],
            ['west', 'West unavailable'],
            ['both', 'Both unavailable'],
          ]
            .map(
              ([value, title]) =>
                '<option value="' +
                value +
                '" ' +
                (closure === value ? 'selected' : '') +
                '>' +
                title +
                '</option>',
            )
            .join('') +
          '</select>'
        if (!stranded)
          html +=
            '<div class="sp-gates">' +
            choice('east', 'East stair', branch === 'east', closure === 'east') +
            choice('west', 'West stair', branch === 'west', closure === 'west') +
            button('assist', 'Assisted', branch === 'assist') +
            '</div>'
      }
      if (!stranded && !assistance && !westRoute && (exiting || !onRoof)) {
        html +=
          heading(exiting ? 'Exit threshold' : 'MP-X02 approach') +
          '<div class="sp-gates">' +
          gates
            .map((g) => button(g, g + (g === 'E01' ? ' · South' : ' · North'), gate === g))
            .join('') +
          '</div>'
      }
      if (stranded)
        html += note(
          'No modelled descent',
          'Neither stair is available. No alternative through the passenger lift is assumed. A waiting bay cannot substitute for a usable escape route.',
        )
      else if (assistance) {
        html +=
          heading('Waiting bay · ' + l.plate.id) +
          '<div class="sp-gates">' +
          choice('bay-east', 'East gallery', side === 'east', closure === 'east') +
          choice('bay-west', 'West lobby', side === 'west', closure === 'west') +
          '</div>'
        html +=
          '<div class="sp-metrics">' +
          metric(
            'To turning pad',
            assistance.distance === null ? 'Blocked' : metres(assistance.distance),
          ) +
          metric('Bay footprint', '1.2 × 0.8 m') +
          '</div>'
        html +=
          '<div class="sp-list">' +
          item('bay', side === 'west' ? 'West call point' : 'East call point', 'Inspect') +
          item('overview', 'Route overview', l.plate.id) +
          '</div>'
        html += sub(
          'The blue path ends at the 1.50 m turning pad. The dashed line marks the transfer to the reserved bay, clear of stair traffic.',
        )
        html += note(
          'Assistance plan · concept',
          'A two-way call identifies the floor and bay. The duty lead confirms contact, assigns a trained team and tracks the person through handover and accountability. No live calls or lift evacuation.',
        )
        html += sub(
          'Verify smoke protection, communication backup, staffing, equipment and accessible transfer arrangements before use.',
        )
        if (onRoof) html += roof
      } else if (westRoute) {
        html +=
          '<div class="sp-metrics" aria-live="polite">' +
          metric(
            'Route estimate',
            westRoute.distance === null ? 'Blocked' : westRoute.distance.toFixed(1) + ' m',
          ) +
          metric('Stair descents', String(floor)) +
          '</div>'
        html +=
          heading('West tower · separate discharge') +
          '<div class="sp-list">' +
          item('overview', 'Approach & bridge', metres(length(westRoute.bridge)), cut === 0) +
          westRoute.runs
            .map((run, j) =>
              item(
                'run-' + (floor - j),
                plates[floor - j].id +
                  ' → ' +
                  (floor - j === 1 ? 'P05 · grade' : plates[floor - j - 1].id),
                metres(length(run)),
                cut === floor - j,
              ),
            )
            .join('') +
          '</div>'
        html += sub(
          'Select a descent for a section view. The switchback stair reaches P05 without entering the east stair, lift or ground lobby.',
        )
        html += note(
          'Proposed route',
          'Verify enclosure, structural supports, capacity and onward passage from P05. The two stairs can share approach paths within the floor.',
        )
        if (onRoof) html += roof
      } else if (exiting) {
        html +=
          '<div class="sp-metrics" aria-live="polite">' +
          metric(
            'Route estimate',
            exit.distance === null ? 'Blocked' : exit.distance.toFixed(1) + ' m',
          ) +
          metric('Stair descents', String(floor)) +
          '</div>'
        html += sectionList(courses, segment, true)
        if (floor)
          html +=
            '<div class="sp-list">' +
            item(
              'flight',
              'Stairs · ' + floor + ' × ' + metres(ft.travel),
              (floor * ft.travel).toFixed(1) + ' m',
            ) +
            '</div>'
        html += sub(
          (floor ? 'Select each floor to trace the descent. ' : '') +
            'Distance ends at the ground threshold. The dashed approach lies beyond it.',
        )
        html += note(
          floor ? 'East descent · no lift' : 'Two ground entrances',
          'E01 and E08 share the east descent. The west stair has a separate discharge to P05. Check door operation and onward passage.',
        )
        if (onRoof) html += roof
      } else {
        const turn = current.turn
        if (onRoof) html += roof
        else {
          html += sub(
            (gate === 'E01' ? 'Visitor walk' : 'Resident lane · check apron transfer') +
              ' · ' +
              (arrival.connected ? '0.90 m interior path connected' : 'Path interrupted') +
              '. ' +
              (floor ? 'Lift for routine access only.' : 'Dashed approach shown for context.'),
          )
          html += sectionList(courses, segment, false)
        }
        html +=
          '<div class="sp-list">' +
          item('turn', 'Turn · Ø 1.50 m', metres(turn.diameter), !detail && shown === floor) +
          (l.board
            ? item('lift', 'Lift boarding', metres(l.board.portal.width), detail === 'lift')
            : '') +
          '</div>'
        if (l.doors.length) {
          html +=
            '<label for="spDoor">Door approach</label><select id="spDoor"><option value="">Choose an opening</option>' +
            l.doors
              .map(
                ({ portal: p, fits }) =>
                  '<option value="' +
                  p.id +
                  '" ' +
                  (detail === p.id ? 'selected' : '') +
                  '>' +
                  (fits ? '' : '⚠ ') +
                  doorName(p.id) +
                  ' · ' +
                  metres(p.width) +
                  '</option>',
              )
              .join('') +
            '</select>'
        }
        if (detail === 'lift' && l.board) {
          const b = l.board
          html += sub(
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
          )
        } else if (checks) {
          const count = checks.patches.filter((p) => p.fits).length
          html += sub(
            'Open width ' +
              metres(checks.portal.width) +
              ' · ' +
              count +
              ' of 2 sides fit the ' +
              probes.width.toFixed(2) +
              ' × ' +
              metres(probes.depth) +
              ' footprint.',
          )
          if (!checks.fits)
            html += note(
              'Approach conflict',
              'The amber footprint overlaps ' + checks.patches.find((p) => !p.fits)?.obstacle + '.',
            )
        } else if (turn.center !== zone.eye && turn.fits)
          html += sub(
            'Shelf shortened and shifted south. A checked 0.48 m link connects the original viewpoint (Ø ' +
              metres(current.atEye.diameter) +
              ') to the full turning pad to its north.',
          )
        else if (!turn.fits)
          html += note(
            'Turning conflict',
            'The 1.50 m circle overlaps ' +
              turn.obstacle +
              '. Review the turning position or move the obstruction.',
          )
        else
          html += sub(
            'Blue circles show 1.50 m turns. Rectangles test straight approaches. Amber marks a conflict at the sampled position.',
          )
      }
    }
    panel.innerHTML = html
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
      '<div class="sp-list">' +
      courses
        .map((c, i) =>
          item(
            'part-' + i,
            plates[c.floor].id +
              ' · ' +
              (down ? c.to : c.from + ' → ' + (c.to === 'Lift lobby' ? 'Lift' : c.to)),
            c.leg.why ? 'Blocked' : c.leg.length.toFixed(1) + ' m',
            i === active && !detail,
          ),
        )
        .join('') +
      '</div>'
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
  viewer.addEventListener('change', (e) => {
    const el = e.target as HTMLSelectElement
    if (el.id === 'spClosure') {
      closure = el.value
      if (closure === branch) branch = closure === 'west' ? 'east' : 'west'
      if (closure === side) side = closure === 'west' ? 'east' : 'west'
      segment = 0
      cut = 0
      visible = true
      draw(true)
      get('Closure').focus({ preventScroll: true })
    }
    if (el.id === 'spZone') {
      select(floor, el.value)
      draw(true)
    }
    if (el.id === 'spDoor') {
      if (el.value) inspect(el.value)
      else {
        detail = ''
        draw(true)
      }
    }
  })
  viewer.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-do],[data-pin]')
    if (!el) return
    const pin = el.dataset.pin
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
    const a = el.dataset.do ?? pin!.replace('gate-', '')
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
  })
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
  loading.hidden = true
  return scene.dispose
}
