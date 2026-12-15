import { projection, reserveRadius } from '@aesircodeworks/eco-campus/architecture'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, polar, type Point } from '@aesircodeworks/eco-campus/core'
import type { navigation } from '../../navigation/navigation'

// Keep dimensions in the label plane. A capture remains a clean image of the model.
export function planOverlay(parent: HTMLElement, nav: ReturnType<typeof navigation>) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.id = 'frameDrawing'
  svg.setAttribute('aria-hidden', 'true')
  parent.append(svg)
  const attrs = (node: SVGElement, values: Record<string, number | string>) => {
    for (const [k, v] of Object.entries(values)) node.setAttribute(k, String(v))
  }
  const circle = document.createElementNS(ns, 'circle')
  const marker = document.createElementNS(ns, 'path')
  const box = document.createElementNS(ns, 'rect')
  const label = document.createElementNS(ns, 'text')
  svg.append(circle, marker, box, label)
  function draw(show: boolean, w: number, h: number) {
    svg.style.display = show ? 'block' : 'none'
    if (!show) return
    const i = nav.level,
      p = plates[i],
      below = plates[i - 1],
      ext = projection(i)
    function toPage([x, y]: number[]): Point {
      const v = world(x, y, p.z).project(nav.camera)
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
    }
    const [cx, cy] = toPage(below?.center ?? p.opening_center)
    const r = (below?.radius ?? reserveRadius) * nav.pixelsPerMeter
    attrs(circle, { cx, cy, r })
    // The maximum difference of the two outer circles lies on their center line.
    const a = ext?.a ?? 0
    const [x1, y1] = toPage(ext?.tip ?? [0, 0])
    const [x2, y2] = toPage(
      below ? polar(below.center[0], below.center[1], below.radius, a) : [reserveRadius, 0],
    )
    const length = Math.hypot(x2 - x1, y2 - y1)
    const tick = (x: number, y: number) => {
      const ux = ((y2 - y1) / length) * 6,
        uy = ((x1 - x2) / length) * 6
      return 'M ' + (x - ux) + ' ' + (y - uy) + ' l ' + ux * 2 + ' ' + uy * 2
    }
    const showDim = !i || !!ext?.length
    marker.style.display = showDim ? 'block' : 'none'
    if (showDim)
      attrs(marker, {
        d: 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2 + ' ' + tick(x1, y1) + ' ' + tick(x2, y2),
      })
    const x = (x1 + x2) / 2,
      y = (y1 + y2) / 2 - 22
    const text = !i ? 'R 8.00 m' : ext?.length ? ext.length.toFixed(2) + ' m' : below.id + ' edge'
    const size = 16 + text.length * 7.1
    label.textContent = text
    attrs(box, { x: x - size / 2, y: y - 11, width: size, height: 22, rx: 5 })
    attrs(label, { x, y: y + 4 })
  }
  return draw
}
