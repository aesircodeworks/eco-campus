import { StudyMarker } from '@/components/Study'
import { type ReactNode, Fragment } from 'react'
import { type Controls } from '@/components/Controls'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { createTerrainSite } from '@aesircodeworks/eco-campus/terrain'
import { Batch, clay, porcelain, mesh } from '@aesircodeworks/eco-campus/three'
import { type XYZ, plates, seeded } from '@aesircodeworks/eco-campus/core'
import {
  tank,
  gallery,
  vault,
  screenAt,
  links,
  sector,
  shellPoint,
} from '@aesircodeworks/eco-campus/systems/water'
import {
  quarantine,
  dirtyCapacity,
  transferPath,
  remoteCapacity,
  receiver,
  type StormFrame,
  type StormRun,
} from '@aesircodeworks/eco-campus/systems/stormwater'
import { waterModel } from '../layers/water/model'
import { studio } from '../rendering/studio'
import { studyCamera, type Projection } from '../rendering/study'

export type View = 'weather' | 'plant' | 'route'
type State = { view: View; frame: StormFrame; run: StormRun; visible: boolean }
const blue = '#166487',
  green = '#136045',
  amber = '#98480e'
const at = (s: typeof tank): XYZ => [s.x, s.y, s.base + s.height]
const metres = (v: number) => v.toFixed(1) + ' m³'

// Display the separate first-flush chamber as a section, using the same
// EC-LOCAL axes as the cistern and the end of the original diversion line.
function chamber(root: T.Group) {
  const { x, y, base: z, width: w, depth: d, height: h } = quarantine
  const batch = new Batch(root)
  batch.box(clay, x, y, z - 0.08, w + 0.24, d + 0.24, 0.16)
  for (const sign of [-1, 1])
    batch.box(porcelain, x + sign * (w / 2 + 0.06), y, z + h / 2, 0.12, d + 0.24, h)
  batch.box(clay, x, y + d / 2 + 0.06, z + h / 2, w, 0.12, h)
  batch.finish()
  const fill = mesh(
    root,
    new T.BoxGeometry(w, d, 1),
    new T.MeshPhongMaterial({ color: 0xc78b46, transparent: true, opacity: 0.84 }),
    false,
  )
  return (v: number) => {
    fill.visible = v > 0
    fill.scale.z = Math.max(0.0001, (h * v) / dirtyCapacity)
    fill.position.set(x, y, z + fill.scale.z / 2)
  }
}

function annotate({ w, h, placeLabel, project }: Projection, s: State) {
  const { frame: f, view, run } = s,
    { water: b } = f
  const svg: ReactNode[] = []
  const path = (pts: XYZ[]) =>
    pts
      .map((p) =>
        project(p)
          .map((v) => v.toFixed(1))
          .join(','),
      )
      .join(' ')
  function tag(point: XYZ, caption: string, color: string, dx: number, dy: number, target?: View) {
    const [x, y] = project(point)
    if (x < 0 || y < 0 || x > w || y > h) return
    const width = caption.length * 6.8 + 20
    const [a, v] = placeLabel(
      x + dx,
      Math.max(x + dx < 180 || x + dx > w - 194 ? 80 : 24, y + dy),
      width,
    )
    svg.push(
      <StudyMarker key={svg.length} command={target} data-go={target || undefined}>
        <path d={`M${x} ${y} L${a} ${v}`} stroke={color} strokeWidth="1.6" />
        <circle cx={x} cy={y} r="4" fill={color} stroke="white" strokeWidth="1.7" />
        <rect
          x={a - width / 2}
          y={v - 12}
          width={width}
          height="24"
          rx="6"
          fill={color}
          stroke="white"
        />
        <text x={a} y={v + 4} textAnchor="middle" fill="white">
          {caption}
        </text>
      </StudyMarker>,
    )
  }
  function line(points: XYZ[], color: string, on: boolean, dashed = false) {
    const p = path(points)
    svg.push(
      <Fragment key={svg.length}>
        <polyline points={p} stroke="#ffffffbc" strokeWidth="5" fill="none" />
        <polyline
          points={p}
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={dashed ? '7 5' : undefined}
          className={on ? 'sw-flow' : ''}
        />
      </Fragment>,
    )
  }
  if (view === 'route') {
    const active = run.powered.transfer
    const color = !active ? amber : green
    // Draw the proposed chamber at its actual footprint, independent of
    // the existing illustrative surface and walkway in the site massing.
    const { x: cx, y: cy, base, width, depth, height } = receiver
    const footprint = (fraction: number) =>
      path([
        [cx - width / 2, cy - depth / 2, base + height],
        [cx + width / 2, cy - depth / 2, base + height],
        [cx + width / 2, cy - depth / 2 + fraction * depth, base + height],
        [cx - width / 2, cy - depth / 2 + fraction * depth, base + height],
      ])
    svg.push(
      <Fragment key={svg.length}>
        <polygon
          points={footprint(1)}
          fill="#ffffffd9"
          stroke={color}
          strokeWidth="1.7"
          strokeDasharray="3 2"
        />
        <polygon points={footprint(f.remote / remoteCapacity)} fill="#65a4bccc" />
      </Fragment>,
    )
    line(transferPath, color, f.sent > 0, true)
    tag(transferPath[0], 'B01 · VAULT', blue, -12, -54, 'plant')
    tag(
      transferPath.at(-1)!,
      run.options.transfer ? 'W2 · ' + metres(f.remote) : 'W2 · TRIAL',
      color,
      10,
      -54,
    )
    if (w > 600)
      tag(
        transferPath[2],
        !run.options.transfer
          ? 'DISCONNECTED'
          : active
            ? f.remote >= remoteCapacity
              ? 'FULL'
              : f.sent
                ? 'PUMPING'
                : 'STANDBY'
            : 'NO POWER',
        color,
        0,
        47,
      )
  } else if (view === 'plant') {
    for (const p of links) {
      const active = {
        flush: b.diverted,
        spill: b.overflow,
        bypass: b.buffered,
        return: b.returned,
        drain: b.drained,
        supply: b.reuse,
        rain: b.harvest,
      }[p.kind]
      if (!p.zone && !p.dome && active > 0)
        line(p.points, p.kind === 'flush' ? amber : p.kind === 'return' ? green : blue, true)
    }
    tag(at(vault), 'Vault · ' + metres(b.vault), b.excess > 0 ? amber : blue, 0, -54, 'route')
    tag(at(tank), 'Tank · ' + metres(b.tank), blue, 0, 49)
    tag(at(gallery), 'Gallery · ' + metres(b.gallery), green, -24, 40)
    tag(at(quarantine), 'Flush · ' + metres(f.dirty), amber, 20, -42)
  } else {
    tag(screenAt, 'Storage ↗', blue, -24, -37, 'plant')
    if (run.options.closed) tag([-6, 30, 38], 'D01 · 12°', green, 62, -24)
    else {
      tag([12, 0, plates[4].z + 0.73], 'Roof drains', green, 48, -30)
      if (w > 560) tag([-18, -10, 5.5], 'Terraces', blue, -62, 0)
    }
  }
  const [x, y] = project([0, 0, 0]),
    [a, c] = project([0, 1, 0])
  const north = (Math.atan2(a - x, y - c) * 180) / Math.PI
  svg.push(
    <g key={svg.length} transform={`translate(38 ${h - 39})`}>
      <circle r="24" fill="#ffffffed" stroke="#d3ded7" />
      <g transform={`rotate(${north})`}>
        <path d="M0 -14L6 6 0 3 -6 6Z" fill="#225943" />
      </g>
      <text x="0" y="17" fill="#174e3d" fontSize="10" textAnchor="middle">
        N
      </text>
    </g>,
  )
  if (view === 'weather' && f.weather.sun) {
    const dot = (bearing: number, color: string, label: string) => {
      const angle = (bearing * Math.PI) / 180
      const [u, v] = project([Math.sin(angle), Math.cos(angle), 0])
      const rot = (Math.atan2(u - x, y - v) * 180) / Math.PI
      svg.push(
        <g key={svg.length} transform={`translate(38 ${h - 39}) rotate(${rot})`}>
          <circle cy="-23" r="4.5" stroke="white" strokeWidth="1.5" fill={color}>
            <title>{label}</title>
          </circle>
        </g>,
      )
    }
    if (f.weather.speed > 0) dot(f.weather.bearing, blue, 'Wind from')
    if (f.weather.sun.altitude > 0) dot(f.weather.sun.bearing, '#c58316', 'Sun')
  }
  return svg
}

export function stormScene(
  ui: Controls,
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  hud: HTMLElement,
) {
  const scene = new T.Scene(),
    light = studio(scene, canvas)
  const studioSun = light.sun.position.clone()
  const studioIntensity = light.sun.intensity
  const model = createCampus(
    { people: false, labels: false },
    { omit: ['people', 'dome'], openDomeSills: true, safetyStudy: true },
  )
  scene.add(model.root)
  const water = waterModel(scene, model)
  const setDirtyWater = chamber(water.root)
  const droplets = new T.BufferGeometry(),
    random = seeded(142)
  const segments: number[] = [],
    shellDrops: number[] = []
  for (let i = 0; i < 740; i++) {
    const a = random() * Math.PI * 2,
      r = Math.sqrt(random()) * 25,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r,
      z = 23 + random() * 18
    segments.push(x, y, z, x, y, z - 0.8)
    const [sx, sy, sz] = shellPoint(
      sector.center + (random() - 0.5) * sector.span,
      Math.acos(Math.sqrt(random())),
    )
    const dz = sz + 1 + random() * 14
    shellDrops.push(sx, sy, dz, sx, sy, dz - 0.8)
  }
  const shellRain = new T.BufferGeometry()
  shellRain.setAttribute('position', new T.Float32BufferAttribute(shellDrops, 3))
  droplets.setAttribute('position', new T.Float32BufferAttribute(segments, 3))
  const rain = new T.LineSegments(
    droplets,
    new T.LineBasicMaterial({
      color: 0x4185a4,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  )
  water.root.add(rain)
  let site: ReturnType<typeof createTerrainSite> | undefined, active: State
  const rig = studyCamera(
    canvas,
    stage,
    hud,
    { light, model },
    (v) => {
      light.draw(v.camera, active.view === 'route', 240)
      ui.show('spHud', active.visible)
      if (active.visible) ui.content('spHud', annotate(v, active))
    },
    80,
    87,
    5,
  )
  function show(s: State, reset = false) {
    const { frame, view } = s
    const change = active?.view !== view || active.run.options.closed !== s.run.options.closed
    const skyChanged = active?.run.options.event !== s.run.options.event
    const route = view === 'route',
      plant = view === 'plant',
      closed = s.run.options.closed
    active = s
    const sun = view === 'weather' && frame.weather.sun
    if (sun && sun.altitude > 0) {
      light.sun.position.setFromSphericalCoords(
        studioSun.length(),
        T.MathUtils.degToRad(90 - sun.altitude),
        T.MathUtils.degToRad(180 - sun.bearing),
      )
      light.sun.intensity = studioIntensity
    } else {
      light.sun.position.copy(studioSun)
      light.sun.intensity = sun ? 0 : studioIntensity
    }
    if (sun || skyChanged || change || reset) light.relight()
    if (route && !site) {
      site = createTerrainSite()
      scene.add(site.root)
    }
    model.root.visible = route
    if (site) site.root.visible = route
    water.root.visible = !route
    if (!route) {
      water.storm(frame.water, closed, plant, frame.i * 0.12)
      setDirtyWater(frame.dirty)
      rain.visible = !plant && frame.weather.rate > 0
      rain.geometry = closed ? shellRain : droplets
      rain.geometry.setDrawRange(0, 2 * Math.min(740, Math.ceil(25 * frame.weather.rate)))
    }
    if (change || reset) {
      const [x, y, z, width, height] = route
        ? [70, -6, 1, 268, 231]
        : plant
          ? [-15, 30, -1.8, 34, 26]
          : closed
            ? [0, 13, 15, 100, 112]
            : [0, 4, 11, 78, 83]
      rig.fitSpan(width, height)
      rig.show(0, [x, y], 1, z)
    } else rig.show(0)
  }
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Home') show(active, true)
  })
  return {
    show,
    orient: rig.orient,
    zoom: rig.zoom,
    dispose() {
      site?.dispose()
      if (rain.geometry !== droplets) droplets.dispose()
      else shellRain.dispose()
      rig.dispose()
    },
  }
}
