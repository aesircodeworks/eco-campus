import * as T from 'three'
import { world } from '@aesircodeworks/eco-campus/three'
import { type Mode } from '@aesircodeworks/eco-campus/core'
import {
  initialLight,
  solar,
  dayBounds,
  lampStrength,
  type Lighting,
  type Season,
} from '@aesircodeworks/eco-campus/systems/lighting'
import type { Campus } from '@aesircodeworks/eco-campus'
import type { studio } from './studio'
import { architecturalLighting } from '@aesircodeworks/eco-campus/systems/lighting'

type Model = Campus
// The drawing cuts through tree and floor plates. Render the shadow map with
// the physical enclosure restored, then put back the exact section visibility.
// A tiny camera looking away from the model only triggers Three's shadow pass.
export function shadowContext(model: Model) {
  const pieces: T.Object3D[] = [...model.levels]
  for (const level of model.levels)
    level.traverse((n) => {
      if (['overhead', 'frames', 'shades', 'curtain', 'Sliding leaf'].includes(n.name))
        pieces.push(n)
    })
  for (const d of model.envelope.doors) pieces.push(d.node)
  const slice = model.root.getObjectByName('trunk-section')!
  return (mode: Mode, render: () => void) => {
    const cut = mode === 'landscape' || mode === 'orbit' || mode === 'plan'
    const original = new Map<T.Object3D, boolean>()
    function show(node: T.Object3D, value: boolean) {
      if (node.visible === value) return
      original.set(node, node.visible)
      node.visible = value
    }
    if (cut) {
      show(model.tree, slice.visible)
      show(slice, false)
      for (const node of pieces) show(node, true)
    } else if (mode === 'envelope' && model.envelope.state.cut) {
      for (const node of pieces)
        if (node.name === 'curtain' || node.parent?.parent?.name === 'B01') show(node, true)
    }
    try {
      render()
    } finally {
      for (const [node, visible] of original) node.visible = visible
    }
  }
}

function solarArc(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const arc = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xbb7421 }))
  const disc = new T.Mesh(
    new T.SphereGeometry(0.75, 24, 16),
    new T.MeshBasicMaterial({ color: 0xffb33d }),
  )
  const halo = new T.Mesh(
    new T.SphereGeometry(1.3, 24, 16),
    new T.MeshBasicMaterial({
      color: 0xffb33d,
      opacity: 0.26,
      transparent: true,
      depthWrite: false,
    }),
  )
  disc.add(halo)
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(0.175, 10, 8),
    new T.MeshBasicMaterial({ color: 0xcf882e }),
    24,
  )
  root.add(arc, disc, dots)
  let season: Season | undefined
  return (s: Lighting, mode: Mode) => {
    root.visible =
      s.path &&
      !s.studio &&
      ['campus', 'envelope', 'tree', 'landscape', 'orbit', 'plan'].includes(mode)
    if (!root.visible) return
    if (season !== s.season) {
      season = s.season
      const { sunrise, sunset } = dayBounds(season)
      const point = (h: number) => world(...solar(h, s.season).direction).multiplyScalar(32)
      arc.geometry.dispose()
      arc.geometry = new T.BufferGeometry().setFromPoints(
        Array.from({ length: 121 }, (_, i) => point(sunrise + ((sunset - sunrise) * i) / 120)),
      )
      dots.count = 0
      for (let h = Math.ceil(sunrise); h <= sunset; h++)
        dots.setMatrixAt(dots.count++, new T.Matrix4().setPosition(point(h)))
      dots.instanceMatrix.needsUpdate = true
      dots.computeBoundingSphere()
    }
    const current = solar(s.hour, s.season)
    disc.visible = current.altitude >= 0
    disc.position.copy(world(...current.direction)).multiplyScalar(32)
  }
}

export function daylight(
  scene: T.Scene,
  light: ReturnType<typeof studio>,
  model: Model,
  settings: Lighting,
) {
  const { sun, fill, fog, renderer, sky } = light
  const arc = solarArc(scene)
  const lamps = architecturalLighting(model)
  const shadow = shadowContext(model)
  const tiny = new T.WebGLRenderTarget(1, 1)
  const empty = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 0.2)
  empty.position.set(0, 500, 0)
  const backdrop = scene.background as T.Color
  const color = (hex: number) => new T.Color(hex)
  let last = ''
  const neutral = initialLight()
  const weather = { ...initialLight(), studio: false }
  function update(
    mode: Mode,
    schematic: boolean,
    climate?: { h: number; cloud: number; lamps: number; season: Season; inspection: boolean },
  ) {
    if (climate) {
      weather.hour = climate.h
      weather.season = climate.season
    }
    const s =
      mode === 'water' || mode === 'energy' || climate?.inspection
        ? neutral
        : climate
          ? weather
          : settings
    const pos = solar(s.hour, s.season)
    const { altitude, daylight: day, beam } = pos
    const key = [s.hour, s.season, s.shadows, s.studio, s.exposure, climate?.cloud].join('/')
    if (key !== last) {
      last = key
      light.relight()
      if (s.studio) {
        sun.position.set(-82, 114, 49)
        sun.intensity = 2.05
        sun.color.setHex(0xfff7ed)
        fill.color.setHex(0xf2f7ff)
        fill.groundColor.setHex(0xe2dfd6)
        fill.intensity = 1.87
        backdrop.setHex(0xe8ecea)
        sky.value.set(0, 0)
      } else {
        sun.position.copy(world(...pos.direction)).multiplyScalar(155)
        const warmth = 1 - T.MathUtils.smoothstep(altitude, 0, 40)
        sun.color.setHex(0xfff8ec).lerp(color(0xffb06a), warmth)
        sun.intensity = beam * (1.85 + warmth * 1.65)
        fill.color.setHex(0x93b6ef).lerp(color(0xe4f0ff), day)
        fill.groundColor.setHex(0x8097c0).lerp(color(0xf0e4d5), day)
        fill.intensity = 0.32 + day * 1.07
        backdrop.setHex(0x101e35).lerp(color(0xe4ecef), day)
        sky.value.set(1 - day, warmth * Math.min(day * 3, 1) * (1 - day * 0.6))
        if (s.exposure) {
          sun.intensity = altitude > 0.001 ? Math.PI : 0
          sun.color.setHex(0xffffff)
          sky.value.set(0, 0)
          backdrop.setHex(0xeff1f0)
        }
      }
      if (climate) {
        sun.intensity *= 1 - 0.94 * climate.cloud
        fill.intensity += 0.1 + day * (0.24 + climate.cloud * 0.23)
        backdrop.lerp(color(0x97adbf), climate.cloud * day * 0.95)
      }
      fog.color.copy(backdrop)
    }
    const intensity = climate?.inspection ? 0 : (climate?.lamps ?? lampStrength(s, pos))
    if (!s.shadows && !s.exposure) sun.shadow.intensity = 0
    arc(s, mode)
    lamps.update(s, mode, schematic ? 0 : intensity)
    const needsShadow =
      !s.studio &&
      !schematic &&
      (s.shadows || s.exposure) &&
      sun.intensity > 0 &&
      (['orbit', 'plan', 'landscape'].includes(mode) ||
        (mode === 'envelope' && model.envelope.state.cut))
    light.beforeShadow(
      needsShadow
        ? () =>
            shadow(mode, () => {
              renderer.setRenderTarget(tiny)
              renderer.render(scene, empty)
              renderer.setRenderTarget(null)
            })
        : undefined,
    )
  }
  return { update }
}
