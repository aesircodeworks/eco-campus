import { type SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { Link } from 'react-router'
import type { Vector3 } from 'three'
import { childPages, pageURL } from './navigation'
import type { Part } from './geometry'
import { measure } from './isometric'

// Anchor only to surfaces actually visible in this selection. A Space that
// spans Levels may have geometry outside the current isolated plate.
export function labelAnchors(entity: SpatialIdentity, parts: readonly Part[]) {
  const byChild = new Map<string, Part[]>()
  for (const part of parts) {
    const id = entity.spatialAddress.length === 3 && part.plate
      ? part.plate : part.owner.spatialAddress[entity.spatialAddress.length]
    if (!id) continue
    let group = byChild.get(id)
    if (!group) byChild.set(id, (group = []))
    group.push(part)
  }
  const anchors = new Map<string, Vector3>()
  for (const [id, group] of byChild) {
    const focus = measure(group)?.focus
    if (focus) anchors.set(id, focus)
  }
  return anchors
}

export type Projection = {
  width: number
  height: number
  points: Map<string, Vector3>
}

export type LabelOptions = {
  labelled: SpatialIdentity[]
  hot: string
  highlight: (id: string) => void
}

export function ModelLabels({
  entity, projection, labelled, hot, highlight,
}: LabelOptions & { entity: SpatialIdentity; projection: Projection }) {
  const { width, height, points } = projection
  const siblings = childPages(entity)
  // The 44 px camera buttons sit 12 px above the lower edge of the canvas.
  // Reserve their row even when a short sheet leaves room for very few pins.
  const labelHeight = height - 64
  const rows = Math.floor((labelHeight - 12) / 66)
  if (rows <= 0 || !labelled.length) return null
  const pins = labelled.flatMap((item) => {
    const point = points.get(item.identifier)
    if (!point) return []
    const x = (width * (point.x + 1)) / 2
    const y = (height * (1 - point.y)) / 2
    return [{ item, x, y }]
  })
  // Spread names down the two margins in projection order. Keep the hovered
  // entry even when a short viewport cannot fit all the visible rows.
  pins.sort((a, b) => Number(b.item.identifier === hot) - Number(a.item.identifier === hot))
  const visible = pins.slice(0, rows * 2).sort((a, b) => a.x - b.x)
  const split = Math.ceil(visible.length / 2)
  const sides = [visible.slice(0, split), visible.slice(split)]
  const labels = sides.flatMap((side, i) =>
    side.sort((a, b) => a.y - b.y).map((pin, j) => ({
      ...pin,
      right: i === 1,
      top: (labelHeight * (j + 0.5)) / side.length,
    })),
  )
  return (
    <div className="page-labels">
      <svg width={width} height={height} aria-hidden="true">
        {labels.map(({ item, x, y, right, top }) => (
          <g key={item.identifier} data-hot={item.identifier === hot}>
            <line x1={right ? width - 30 : 30} y1={top} x2={x} y2={y} />
            <circle cx={x} cy={y} r={4.5} />
          </g>
        ))}
      </svg>
      {labels.map(({ item, right, top }) => (
        <Link
          key={item.identifier}
          className="page-pin"
          data-hot={hot === item.identifier}
          to={pageURL(item)}
          title={item.name + ' · ' + item.referenceCode}
          style={{ top, [right ? 'right' : 'left']: 'var(--pin-edge)' }}
          onMouseEnter={() => highlight(item.identifier)}
          onMouseLeave={() => highlight('')}
          onFocus={() => highlight(item.identifier)}
          onBlur={() => highlight('')}
        >
          <strong>{item.name}</strong>
          {siblings.some((s) => s !== item && s.name === item.name) && (
            <span className="page-code">{item.referenceCode}</span>
          )}
        </Link>
      ))}
    </div>
  )
}
