import { escapeHTML } from './ui'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { type XYZ, type Point } from '@aesircodeworks/eco-campus/core'
import { studyCamera, type Projection } from '../rendering/study'
import { studio } from '../rendering/studio'
export const green = 0x21674f,
  amber = 0xb25a24,
  blue = 0x256e8c,
  pale = 0xe4e7e3
export function stage(canvas: HTMLCanvasElement, container: HTMLElement, hud: HTMLElement) {
  const scene = new T.Scene(),
    light = studio(scene, canvas)
  const model = createCampus(
    { people: false, labels: false },
    { safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] },
  )
  for (const door of model.doors.values()) door.open()
  model.update(2)
  const overlay = new T.Group()
  overlay.rotation.x = -Math.PI / 2
  scene.add(overlay, model.root)
  const labels: { p: XYZ; title: string; ink: number; dy: number; cmd?: string }[] = []
  const polylines: { pts: XYZ[]; ink: number; dashed: boolean }[] = []
  let external: T.Group | undefined
  let visible = true
  const color = (n: number) => '#' + n.toString(16).padStart(6, '0')
  function hudDraw({ w, h, project }: Projection) {
    hud.hidden = !visible
    if (!visible) return
    let s = `<svg width="100%" height="100%" role="group" aria-label="Model labels">`
    for (const p of polylines) {
      const path = p.pts
        .map((x) =>
          project(x)
            .map((n) => n.toFixed(1))
            .join(','),
        )
        .join(' ')
      s += `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><polyline points="${path}" stroke="white" opacity=".9" stroke-width="5.5"/><polyline points="${path}" stroke="${color(p.ink)}" stroke-width="3" ${p.dashed ? 'stroke-dasharray="6 5"' : ''}/></g>`
    }
    const used: Point[] = []
    for (const t of labels) {
      const [x, y] = project(t.p)
      if (x < 0 || x > w || y < 0 || y > h) continue
      const width = t.title.length * 7 + 22
      const l = Math.min(w - width / 2 - 7, Math.max(width / 2 + 7, x))
      const v = Math.max(89, Math.min(h - 81, y + t.dy))
      const top = [0, 31, -31, 62, -62, 93, -93]
        .map((z) => z + v)
        .find(
          (m) =>
            m > 68 &&
            m < h - 58 &&
            !used.some(([a, b]) => Math.abs(a - l) < width + 12 && Math.abs(m - b) < 30),
        )
      if (top === undefined) continue
      used.push([l, top])
      s += `<g ${t.cmd ? 'class="sp-hit" role="button" tabindex="0" aria-label="' + escapeHTML(t.title) + '" data-cmd="' + escapeHTML(t.cmd) + '"' : ''}><path d="M${x} ${y} L${l} ${top}" stroke="${color(t.ink)}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="4" stroke="white" stroke-width="2" fill="${color(t.ink)}"/><rect x="${l - width / 2}" y="${top - 12}" width="${width}" height="24" rx="6" fill="${color(t.ink)}" stroke="white"/><text x="${l}" y="${top + 4}" text-anchor="middle" fill="white">${escapeHTML(t.title)}</text></g>`
    }
    const focused = hud.contains(document.activeElement)
      ? (document.activeElement as SVGElement).dataset.cmd
      : undefined
    hud.innerHTML = s + '</svg>'
    if (focused)
      hud
        .querySelector<SVGElement>('[data-cmd="' + CSS.escape(focused) + '"]')
        ?.focus({ preventScroll: true })
  }
  let extent = 60,
    centre: XYZ = [0, 0, 0],
    key = ''
  const rig = studyCamera(
    canvas,
    container,
    hud,
    { light, model },
    (v) => {
      light.draw(v.camera, extent > 115, Math.max(120, extent * 0.72))
      hudDraw(v)
    },
    75,
    70,
    8,
  )
  const owned = new Set<T.BufferGeometry | T.Material>()
  const materials = new Map<string, T.Material>()
  function material(ink: number, opacity: number) {
    const k = ink + '-' + opacity
    let m = materials.get(k)
    if (!m) {
      m = new T.MeshPhongMaterial({
        color: ink,
        transparent: opacity < 1,
        depthWrite: opacity === 1,
        opacity,
        side: T.DoubleSide,
      })
      materials.set(k, m)
      owned.add(m)
    }
    return m
  }
  function add(g: T.BufferGeometry, ink: number, opacity = 1, mine = true) {
    if (mine) owned.add(g)
    const mesh = new T.Mesh(g, material(ink, opacity))
    mesh.castShadow = opacity === 1
    mesh.receiveShadow = true
    overlay.add(mesh)
    return mesh
  }
  function box(at: XYZ, size: XYZ, a = 0, ink = pale, opacity = 1) {
    const node = add(new T.BoxGeometry(...size), ink, opacity)
    node.position.set(...at)
    node.rotation.z = a
    return node
  }
  function ball(p: XYZ, r: number, ink = green, alpha = 1) {
    const n = add(new T.SphereGeometry(r, 12, 8), ink, alpha)
    n.position.set(...p)
    return n
  }
  function pipe(points: XYZ[], r: number, ink: number, alpha = 1) {
    const up = new T.Vector3(0, 1, 0)
    for (let j = 1; j < points.length; j++) {
      const a = new T.Vector3(...points[j - 1]),
        b = new T.Vector3(...points[j])
      const len = a.distanceTo(b)
      if (len < 0.00001) continue
      const n = add(new T.CylinderGeometry(r, r, len, 8), ink, alpha)
      n.position.copy(a).lerp(b, 0.5)
      n.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
    }
  }
  const label = (p: XYZ, title: string, ink = green, dy = -42, cmd?: string) =>
    labels.push({ p, title, ink, dy, cmd })
  const line = (pts: XYZ[], ink = blue, dashed = false) => polylines.push({ pts, ink, dashed })
  function clear() {
    for (const v of owned) v.dispose()
    owned.clear()
    materials.clear()
    overlay.clear()
    labels.length = polylines.length = 0
    if (external) scene.remove(external)
    external = undefined
    model.root.visible = false
  }
  function showExternal(g: T.Group) {
    external = g
    scene.add(g)
  }
  function building(i?: number) {
    model.root.visible = true
    model.sync(
      i === undefined ? 'assembly' : 'orbit',
      { ...normalLayers, people: false, facade: true, trees: true },
      0,
      i ?? 0,
    )
    if (i === undefined) model.tree.visible = true
  }
  function fit() {
    rig.fitSpan(extent, extent * 0.95)
    rig.show(0, [centre[0], centre[1]], 1, centre[2])
  }
  function present(id: string, at: XYZ, span: number) {
    centre = at
    extent = span
    light.relight()
    if (key !== id) {
      key = id
      fit()
    } else rig.show(0)
  }
  function fitKey(e: KeyboardEvent) {
    if (e.key === 'Home') {
      e.preventDefault()
      fit()
    }
  }
  function activate(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const target = (e.target as Element).closest('[data-cmd]')
    if (!target) return
    e.preventDefault()
    if (!e.repeat) target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }
  canvas.addEventListener('keydown', fitKey)
  hud.addEventListener('keydown', activate)
  return {
    model,
    building,
    showExternal,
    clear,
    add,
    box,
    pipe,
    ball,
    label,
    line,
    present,
    fit,
    orient: rig.orient,
    zoom: rig.zoom,
    show(on: boolean) {
      visible = on
      rig.show(0)
    },
    dispose() {
      canvas.removeEventListener('keydown', fitKey)
      hud.removeEventListener('keydown', activate)
      clear()
      rig.dispose()
    },
  }
}
export type Stage = ReturnType<typeof stage>
