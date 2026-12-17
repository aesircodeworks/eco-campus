import type { Controls } from '@/components/Controls'
import { projection, reserveRadius } from '@aesircodeworks/eco-campus/architecture'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, polar, type Point } from '@aesircodeworks/eco-campus/core'
import type { navigation } from '../../navigation/navigation'

// Keep dimensions in the label plane. A capture remains a clean image of the model.
export function planOverlay(ui: Controls, nav: ReturnType<typeof navigation>) {
  function draw(show: boolean, w: number, h: number) {
    if (!show) return ui.content('frameDrawing', null)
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
    const x = (x1 + x2) / 2,
      y = (y1 + y2) / 2 - 22
    const text = !i ? 'R 8.00 m' : ext?.length ? ext.length.toFixed(2) + ' m' : below.id + ' edge'
    const size = 16 + text.length * 7.1
    ui.content(
      'frameDrawing',
      <svg id="frameDrawing" aria-hidden="true">
        <circle cx={cx} cy={cy} r={r} />
        {showDim && <path d={['M', x1, y1, 'L', x2, y2, tick(x1, y1), tick(x2, y2)].join(' ')} />}
        <rect x={x - size / 2} y={y - 11} width={size} height={22} rx={5} />
        <text x={x} y={y + 4}>
          {text}
        </text>
      </svg>,
    )
  }
  return draw
}
