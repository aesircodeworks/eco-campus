import { useControl } from './Controls'
import { viewIds, type Mode } from '@aesircodeworks/eco-campus/core'
import {
  ArrowUpDown,
  Box,
  Footprints,
  Landmark,
  Layers,
  Map,
  Orbit,
  PanelTop,
  type LucideIcon,
} from 'lucide-react'
import { Button } from './ui/button'

type Choice = readonly [Mode, string, LucideIcon, string?]
const cameras = {
  orbit: ['Interior', Orbit],
  plan: ['Plan', Map],
  walk: ['Walk', Footprints],
  exploded: ['Exploded', Layers],
  campus: ['Campus', Landmark],
} satisfies Record<(typeof viewIds)[number], [string, LucideIcon]>
// Keep camera ordering aligned with the 1–5 keyboard shortcuts.
const building = viewIds.map((id): Choice => [id, ...cameras[id]])
const structure: Choice[] = [
  ['assembly', 'Assembly', Box],
  ['orbit', 'Floor', Orbit],
  ['plan', 'Plan', PanelTop],
  ['exploded', 'Exploded', ArrowUpDown],
]
const site: Choice[] = [
  ['orbit', 'Orbit', Orbit, 'Orbit view'],
  ['plan', 'Plan', Map, 'North-up plan'],
]
const terrain: Choice[] = [...site, ['walk', 'Walk route', Footprints]]

export function ViewSelector({
  view,
  mode,
  onMode,
}: {
  view: string
  mode?: Mode
  onMode: (mode: Mode) => void
}) {
  const map = view === 'terrain' || view === 'expansion'
  const orbit = useControl('mp-orbit'),
    plan = useControl('mp-plan'),
    walk = useControl('mp-walk')
  const siteState: Partial<Record<Mode, typeof orbit>> = { orbit, plan, walk }
  const frame = view === 'structure'
  const options = map ? (view === 'terrain' ? terrain : site) : frame ? structure : building
  const prefix = map ? 'mp' : frame ? 'frame' : 'mode'
  return (
    <nav
      id={map ? 'mp-views' : frame ? 'frameModes' : 'modes'}
      aria-label={map ? 'Site view' : frame ? 'Structure views' : 'Camera view'}
    >
      {options.map(([id, label, Icon, name]) => (
        <Button
          key={id}
          variant="segment"
          size="segment"
          id={prefix + '-' + id}
          aria-label={name ?? label}
          title={label}
          aria-pressed={map ? siteState[id]?.pressed : mode === id}
          onClick={map ? siteState[id]?.onClick : () => onMode(id)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </Button>
      ))}
    </nav>
  )
}
