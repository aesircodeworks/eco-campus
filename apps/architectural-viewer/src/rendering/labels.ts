import type { Point } from '@aesircodeworks/eco-campus/core'

export type Bounds = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>

// The study labels are 24px tall. Keep the leader attached to its 3D point
// and move only its label, choosing the nearest free edge of a tool or label.
export function labelLayout(width: number, height: number, tools: Bounds[]) {
  const occupied = tools.slice()
  return (x: number, y: number, labelWidth: number): Point => {
    const dx = labelWidth / 2 + 5,
      dy = 17
    const left = Math.max(dx, Math.min(width - dx, x))
    const top = Math.max(dy, Math.min(height - dy, y))
    const xs = [left],
      ys = [top]
    for (const box of occupied) {
      xs.push(box.left - dx, box.right + dx)
      ys.push(box.top - dy, box.bottom + dy)
    }
    let best: Point = [left, top],
      distance = Infinity
    for (const a of xs) {
      if (a < dx || a > width - dx) continue
      for (const b of ys) {
        if (b < dy || b > height - dy) continue
        const d = (a - left) ** 2 + (b - top) ** 2
        if (
          d >= distance ||
          occupied.some(
            (box) =>
              a + dx > box.left && a - dx < box.right && b + dy > box.top && b - dy < box.bottom,
          )
        )
          continue
        best = [a, b]
        distance = d
      }
    }
    const [cx, cy] = best
    occupied.push({
      left: cx - labelWidth / 2,
      right: cx + labelWidth / 2,
      top: cy - 12,
      bottom: cy + 12,
    })
    return best
  }
}
