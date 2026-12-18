import type { Span } from './network.js'

// Terrain and forest generation project many known grid points onto the same spans.
export function projectOnSpan({ a, b, length }: Span, x: number, y: number) {
  const along = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (length * length)
  const t = Math.max(0, Math.min(along, 1))
  const px = a[0] + (b[0] - a[0]) * t,
    py = a[1] + (b[1] - a[1]) * t
  return { x: px, y: py, z: a[2] + (b[2] - a[2]) * t, distance: Math.hypot(x - px, y - py) }
}
