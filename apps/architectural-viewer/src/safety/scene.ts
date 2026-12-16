import { plates, polar, type Point } from '@aesircodeworks/eco-campus/core'
import {
  normalLayers,
  stair,
  stairRadius,
  rise,
  stepAngle,
  steps,
  lift,
} from '@aesircodeworks/eco-campus/spatial'
import {
  approach,
  threshold,
  gates,
  head,
  foot,
  lobby,
  reviewSafety,
  probes,
  west,
  bayCorners,
  type Course,
  type Gate,
} from '@aesircodeworks/eco-campus/safety'
import { studyCamera, studyModel, type Projection } from '../rendering/study'

export type View = {
  mode: 'evacuation' | 'access' | 'stairs'
  floor: number
  gate: Gate
  course?: Course
  selected: string
  detail: string
  visible: boolean
  westRoute: ReturnType<ReturnType<typeof reviewSafety>['westExit']>
  assistance: ReturnType<ReturnType<typeof reviewSafety>['levels'][number]['toBay']>
  stranded: boolean
  cut: number
}
const green = 'var(--green)',
  blue = 'var(--blue)',
  amber = 'var(--amber)'
const arc = (a: number, b: number, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => polar(0, 0, stairRadius, a + ((b - a) * i) / n))

export function safetyScene(canvas: HTMLCanvasElement, stage: HTMLElement, hud: HTMLElement) {
  const { model, light, studioFloor, tower } = studyModel(canvas)
  const review = reviewSafety(model)
  let active: View | undefined
  const rig = studyCamera(canvas, stage, hud, { light, model }, render)
  function sketch(v: View, { w, h, project: screen }: Projection) {
    hud.hidden = !v.visible
    if (!v.visible) return
    const level = review.levels[v.floor]
    const z = level.plate.z
    const project = (p: Point, height = 0.08): Point => screen([...p, z + height])
    const points = (line: Point[]) => line.map((p) => project(p).join(',')).join(' ')
    let land = '',
      tags = ''
    const occupied: Point[] = []
    function chip(at: Point, label: string, color: string, dy = -34, action = '', height = 0.08) {
      const [x, y] = project(at, height)
      if (x < 0 || y < 0 || x > w || y > h) return
      const width = label.length * 6.75 + 22
      const cx = Math.min(w - width / 2 - 4, Math.max(width / 2 + 4, x))
      let cy = Math.min(h - 16, Math.max(17, y + dy))
      for (const [u, v] of occupied) {
        if (Math.abs(u - cx) < 86 && Math.abs(v - cy) < 28) cy = v > h / 2 ? v - 30 : v + 30
      }
      occupied.push([cx, cy])
      tags +=
        '<g ' +
        (action ? 'class="sp-hit" data-pin="' + action + '"' : '') +
        '><path d="M' +
        x +
        ' ' +
        y +
        ' L' +
        cx +
        ' ' +
        cy +
        '" stroke="' +
        color +
        '" stroke-width="1.4"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="4.5" fill="' +
        color +
        '" stroke="var(--paper)" stroke-width="2"/><rect x="' +
        (cx - width / 2) +
        '" y="' +
        (cy - 12) +
        '" width="' +
        width +
        '" height="24" rx="7" fill="' +
        color +
        '" stroke="var(--paper)"/><text x="' +
        cx +
        '" y="' +
        (cy + 4) +
        '" text-anchor="middle" fill="var(--paper)">' +
        label +
        '</text></g>'
    }
    function route(line: Point[], color: string, dashed = false) {
      if (line.length < 2) return
      const path = points(line)
      land +=
        '<polyline points="' +
        path +
        '" stroke="var(--paper)" stroke-width="8"/><polyline points="' +
        path +
        '" stroke="' +
        color +
        '" stroke-width="4.6" ' +
        (dashed ? 'stroke-dasharray="5 7"' : '') +
        '/>'
      if (dashed) return
      let next = 31
      for (let i = 1; i < line.length; i++) {
        const [x, y] = project(line[i - 1]),
          [u, b] = project(line[i])
        const dx = u - x,
          dy = b - y,
          length = Math.hypot(dx, dy)
        for (; next < length; next += 51) {
          land +=
            '<path d="M-4 -4 L1 0 -4 4" transform="translate(' +
            (x + (dx * next) / length) +
            ' ' +
            (y + (dy * next) / length) +
            ') rotate(' +
            (Math.atan2(dy, dx) * 180) / Math.PI +
            ')" stroke="' +
            color +
            '" stroke-width="5"/><path d="M-4 -4 L1 0 -4 4" transform="translate(' +
            (x + (dx * next) / length) +
            ' ' +
            (y + (dy * next) / length) +
            ') rotate(' +
            (Math.atan2(dy, dx) * 180) / Math.PI +
            ')" stroke="var(--paper)" stroke-width="2"/>'
        }
        next -= length
      }
    }
    function area(corners: Point[], fits: boolean, selected: boolean, action: string) {
      const color = fits ? blue : amber
      land +=
        '<polygon class="sp-hit" data-pin="' +
        action +
        '" points="' +
        points(corners) +
        '" fill="' +
        color +
        '" fill-opacity="' +
        (selected ? 0.36 : 0.18) +
        '" stroke="' +
        color +
        '" stroke-width="' +
        (selected ? 2.6 : 1.6) +
        '"/>'
    }
    function ring(turn: (typeof level.zones)[number]['turn'], selected: boolean, action: string) {
      const [x, y] = turn.center
      area(
        Array.from({ length: 48 }, (_, i) => polar(x, y, probes.turn / 2, (i * Math.PI) / 24)),
        turn.fits,
        selected,
        action,
      )
    }
    const access = v.mode === 'access'
    if (v.stranded) {
      chip(head, 'CLOSED', amber)
      if (level.link) chip(level.link.inside, 'CLOSED', amber)
    } else if (v.assistance) {
      const { route: line, bay, turn, side } = v.assistance
      area(bayCorners(bay), true, true, 'bay')
      ring({ center: turn, fits: true, diameter: probes.turn, obstacle: '' }, true, 'bay')
      if (line.length) {
        route(line, blue)
        route([turn, bay], blue, true)
        chip(line[0], 'START', blue, 34)
      }
      chip(bay, (side === 'east' ? 'E · ' : 'W · ') + level.plate.id + ' CALL', blue, -42, 'bay')
    } else if (v.westRoute) {
      const { bridge, runs } = v.westRoute
      if (!v.cut && bridge.length) {
        route(bridge, green)
        chip(bridge[0], 'START', green, 36)
        chip(bridge.at(-1)!, 'WEST ↓', green, -37, 'tower')
      }
      if (bridge.length) {
        for (const [j, run] of runs.entries()) {
          if (v.cut && v.floor - j !== v.cut) continue
          const pts = run.map(([x, y, u]) => project([x, y], u - z + 0.08).join(',')).join(' ')
          land +=
            '<polyline points="' +
            pts +
            '" stroke="var(--paper)" stroke-width="6"/><polyline points="' +
            pts +
            '" stroke="' +
            amber +
            '" stroke-width="3.5"/>'
          if (v.cut) {
            const [x, y, u] = run[0]
            chip([x, y], plates[v.cut].id, green, -44, '', u - z)
            if (v.cut > 1) chip([x, y], plates[v.cut - 1].id, amber, 43, '', u - z - rise)
          }
        }
        if (v.cut < 2) chip(west.discharge, 'P05 · GRADE', amber, 35, '', -z)
      }
    } else if (v.mode === 'stairs') {
      const flight = review.flights[v.floor]
      const tread = (j: number, t: number) =>
        polar(0, 0, stairRadius, stepAngle(j) + (stepAngle(j + 1) - stepAngle(j)) * t)
      const at = (j: number, t: number) => project(tread(j, t), (j + 1) * flight.riser)
      const line = Array.from({ length: steps }, (_, j) => [at(j, 0), at(j, 0.5), at(j, 1)]).flat()
      const path = [project(foot), ...line, project(head, rise)].join(' ')
      land +=
        '<polyline points="' +
        path +
        '" stroke="var(--paper)" stroke-width="8"/><polyline points="' +
        path +
        '" stroke="' +
        green +
        '" stroke-width="4"/>'
      for (const sample of flight.samples) {
        const [x, y] = project(sample.point, sample.height)
        land +=
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="1.6" fill="' +
          (sample.fits ? green : amber) +
          '"/>'
      }
      chip(foot, level.plate.id + ' · FOOT', green, 36)
      chip(head, plates[v.floor + 1].id + ' · HEAD', green, -36, '', rise)
      chip(tread(steps / 2 - 1, 0.5), 'LANDING', amber, -47, '', rise / 2)
    } else {
      if (!v.floor) {
        for (const gate of gates) {
          const selected = gate === v.gate
          const color = selected ? (access ? blue : green) : 'var(--ink)'
          const segment = approach(gate)
          route(access ? segment : segment.slice().reverse(), color, true)
          if (!v.detail)
            chip(
              threshold(gate),
              gate + (gate === 'E01' ? ' · SOUTH' : ' · NORTH'),
              color,
              gate === 'E01' ? 31 : -31,
              'gate-' + gate,
            )
        }
      }
      const c = v.course
      if (c && !v.detail) {
        route(c.leg.line, access ? blue : green)
        if (c.leg.line.length) {
          const first = c.leg.line[0],
            last = c.leg.line.at(-1)!
          if (access) {
            if (c.from === 'Lift lobby') chip(first, 'LIFT', blue, 33)
            chip(last, c.to === 'Lift lobby' ? 'LIFT' : 'ARRIVE', blue, -36)
          } else {
            chip(
              first,
              c.from === 'Stair foot' ? 'STAIR FOOT' : 'START',
              green,
              c.from === 'Stair foot' ? 36 : -36,
            )
            if (v.floor) chip(last, 'STAIR ↓', amber, -37)
          }
        }
      }
      if (access) {
        for (const { zone, turn } of level.zones) {
          const current = zone.id === v.selected && !v.detail
          ring(turn, current, zone.id)
          if (current && turn.center !== zone.eye) route([zone.eye, turn.center], blue, true)
          if (!turn.fits && !current && !v.detail) chip(turn.center, 'TURN', amber, 32, zone.id)
          if (current && (!turn.fits || !c))
            chip(turn.center, turn.fits ? 'TURN' : 'TIGHT', turn.fits ? blue : amber, 34)
        }
        for (const { portal: p, patches, fits } of level.doors) {
          for (const patch of patches) area(patch.corners, patch.fits, v.detail === p.id, p.id)
          if (v.detail === p.id || (!fits && !v.detail))
            chip(
              [p.center.x, p.center.y],
              v.detail ? p.width.toFixed(2) + ' m' : p.id,
              fits ? blue : amber,
              -38,
              p.id,
            )
        }
        if (level.board) {
          const b = level.board
          ring(b.turn, v.detail === 'lift', 'lift')
          area(b.outside.corners, b.outside.fits, v.detail === 'lift', 'lift')
          if (v.detail === 'lift') {
            const car: Point = [lift.x, lift.y]
            route([lobby, car], blue, true)
            area(
              [
                [-0.6, -0.4],
                [0.6, -0.4],
                [0.6, 0.4],
                [-0.6, 0.4],
              ].map(([x, y]): Point => [x + lift.x, y + lift.y]),
              b.platformFits,
              true,
              'lift',
            )
            chip(car, 'CAR', blue, 36)
            chip(lobby, 'Ø 1.50 m', b.turn.fits ? blue : amber)
          }
        }
      } else if (v.floor < review.flights.length) {
        land +=
          '<polyline points="' +
          points(arc(stair.start, stair.end)) +
          '" stroke="' +
          amber +
          '" stroke-dasharray="2 6" stroke-width="3"/>'
        if (!v.floor) chip(foot, 'STAIR ↑', amber, -42, 'stairs')
      }
    }
    hud.innerHTML =
      '<svg width="100%" height="100%" aria-hidden="true"><g fill="none" stroke-linejoin="round" stroke-linecap="round">' +
      land +
      '</g>' +
      tags +
      '</svg>'
  }
  function render(view: Projection) {
    if (!active) return
    const { camera, plan, heading } = view
    if (
      model.sync(
        plan ? 'plan' : 'orbit',
        { ...normalLayers, people: false, facade: active.mode !== 'stairs' },
        0,
        active.floor,
        heading,
        { stairStudy: active.mode === 'stairs' },
      )
    )
      light.relight()
    const { westRoute, assistance, cut, floor } = active
    const showTower = !!westRoute
    if (showTower) studioFloor.position.z = -0.83
    if (cut) model.levels[floor].visible = false
    tower.forEach((group, i) => {
      group.visible = showTower ? (cut ? i === cut || i === cut - 1 : i <= floor) : i === floor
      const flights = group.getObjectByName('Return stair')
      if (flights) flights.visible = showTower ? i < (cut || floor) : i === floor
      const bridge = group.getObjectByName('West bridge')
      if (bridge) bridge.visible = !cut
      const approach = group.getObjectByName('Bridge span')
      if (approach) approach.visible = i === floor && !cut
    })
    if (assistance && assistance.side === 'west') studioFloor.position.z = plates[floor].z - 0.83
    light.draw(camera, false)
    sketch(active, view)
  }
  function show(v: View, focus?: Point, zoom = 1) {
    const last = active?.floor
    if (v.cut !== active?.cut || !!active?.westRoute !== !!v.westRoute) light.relight()
    if (!active || last !== v.floor || active.mode !== v.mode || active.detail !== v.detail)
      light.relight()
    active = v
    const stop = review.levels[v.floor].board ? v.floor : 0
    model.elevator.restore({
      stop,
      target: stop,
      phase: v.mode === 'access' ? 'open' : 'parked',
      aboard: false,
      time: 0,
      queued: null,
    })
    if (v.cut && focus)
      rig.show(v.floor, [-35.3, 10.4], 3, plates[v.cut].z - plates[v.floor].z - rise / 2)
    else rig.show(v.floor, focus, zoom)
  }
  return { ...rig, review, show }
}
