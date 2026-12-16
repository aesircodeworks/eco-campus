import type { Mode } from '@aesircodeworks/eco-campus/core'
import { ViewSelector } from './ViewSelector'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import {
  ArrowLeft,
  Building2,
  ClipboardCheck,
  Network,
  Cable,
  Camera,
  CloudRain,
  CloudSun,
  Cuboid,
  Droplets,
  House,
  Landmark,
  Map,
  Maximize,
  Menu,
  Minimize,
  Mountain,
  PanelsTopLeft,
  ShieldCheck,
  Sprout,
  Sun,
  Trees,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Button } from './ui/button'
import { SheetClose } from './ui/sheet'
import { ViewerGuide } from './ViewerGuide'
import { Picker } from './Picker'

const places = {
  home: ['Home', House],
  campus: ['Central campus', Landmark],
  interior: ['Tree building', Building2],
  expansion: ['Master plan', Map],
  terrain: ['Terrain', Mountain],
} satisfies Record<string, [string, LucideIcon]>
const studies = {
  climate: ['Climate', CloudSun],
  energy: ['Energy', Zap],
  water: ['Water cycle', Droplets],
  lighting: ['Lighting', Sun],
  landscape: ['Landscape', Sprout],
  envelope: ['Envelope', PanelsTopLeft],
  tree: ['Tree & atrium', Trees],
  structure: ['Structure', Cuboid],
  services: ['Services', Cable],
  safety: ['Safety', ShieldCheck],
  stormwater: ['Stormwater', CloudRain],
  electrical: ['Electrical', Zap],
  coordination: ['Coordination', Network],
  'campus-review': ['Campus review', ClipboardCheck],
} satisfies Record<string, [string, LucideIcon]>
const cameras: Record<string, string> = {
  walk: 'Walk',
  plan: 'Plan',
  exploded: 'Exploded',
  stairs: 'Stairs',
  elevator: 'Elevator',
}
const destinations: Record<string, [string, LucideIcon]> = { ...places, ...studies }
const related: Record<string, (keyof typeof studies | keyof typeof places)[]> = {
  stormwater: ['climate', 'water', 'electrical'],
  electrical: ['stormwater', 'safety'],
  safety: ['terrain', 'electrical'],
  coordination: ['stormwater', 'campus-review'],
  'campus-review': ['coordination', 'terrain'],
}
const revisions: Record<string, string> = {
  expansion: 'MP-X01',
  terrain: 'MP-X02',
  safety: 'P03.12',
  electrical: 'P03.13',
  stormwater: 'P03.14',
  coordination: 'B01',
  'campus-review': 'P11',
}
const nameOf = (view: string) => destinations[view]?.[0] ?? cameras[view]

function RelatedViews({ view }: { view: string }) {
  return (
    <div role="navigation" aria-label="Related views" className="hidden min-[980px]:flex">
      {related[view].map((key) => {
        const [label, Icon] = destinations[key]
        return (
          <Button asChild key={key} variant="ghost" className="text-primary">
            <a href={'#' + key}>
              <Icon aria-hidden="true" />
              {label}
            </a>
          </Button>
        )
      })}
    </div>
  )
}

function Brand({ view }: { view: string }) {
  return (
    <a
      href="#home"
      className="identity"
      aria-label="Eco Campus home"
      aria-current={view === 'home' ? 'page' : undefined}
    >
      <svg
        className="mark"
        viewBox="0 0 42 42"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 32a19 19 0 0 1 38 0H2Z M6 36h30 M21 13a26 26 0 0 0-10 19m10-19a26 26 0 0 1 10 19" />
        <path d="M21 32v-7m0 4c-5-1-6-5-6-7 4 0 6 3 6 7Zm0-3c0-5 3-7 6-7 0 3-1 6-6 7Z" />
      </svg>
      <div>
        <h1>Eco Campus</h1>
        {view !== 'home' && (
          <div aria-live="polite" className="text-[12px] leading-tight font-semibold text-primary">
            {nameOf(view)}
          </div>
        )}
      </div>
      {view !== 'home' && <span className="revision">{revisions[view] ?? 'P03.11'}</span>}
    </a>
  )
}

function DestinationGroup({
  label,
  items,
  view,
}: {
  label: string
  items: typeof destinations
  view: string
}) {
  return (
    <section aria-label={label} className="mb-4">
      <h3 className="m-0 px-2 py-2 text-[11px] font-bold tracking-[.13em] text-muted-foreground uppercase">
        {label}
      </h3>
      <div className="grid grid-cols-2 gap-1">
        {Object.entries(items).map(([key, [name, Icon]]) => {
          const active = key === view
          return (
            <SheetClose key={key} asChild>
              <Button
                asChild
                variant={active ? 'default' : 'ghost'}
                className="justify-start px-2 text-[13px] min-[380px]:px-3 min-[380px]:text-[14px]"
              >
                <a id={key} href={'#' + key} aria-current={active ? 'page' : undefined}>
                  <Icon aria-hidden="true" />
                  {name}
                </a>
              </Button>
            </SheetClose>
          )
        })}
      </div>
    </section>
  )
}

function Fullscreen({ compact }: { compact: boolean }) {
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  if (!document.fullscreenEnabled) return null
  const Icon = full ? Minimize : Maximize
  const name = full ? 'Exit full screen' : 'Full screen'
  return (
    <Button
      id={compact ? undefined : 'fullscreen'}
      variant="ghost"
      size={compact ? 'default' : 'icon'}
      title={name}
      aria-label={name}
      onClick={async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        } catch {
          window.alert('Full screen is unavailable in this window.')
        }
      }}
    >
      <Icon />
      {compact && name}
    </Button>
  )
}

type HeaderActions = { onExit: () => void; onMode: (mode: Mode) => void }
function ViewerHeader({
  view,
  mode,
  onExit,
  onMode,
}: HeaderActions & { view: string; mode?: Mode }) {
  const site = view === 'expansion' || view === 'terrain'
  const dedicated = Object.hasOwn(related, view)
  const building = !site && !dedicated && view !== 'home'
  const capture = site ? 'mp-capture' : 'capture'
  const active = cameras[view] ? 'interior' : view
  const walk = view === 'walk'
  const exit = walk ? 'Exit Walk' : 'Return to building'
  return (
    <>
      <Brand view={view} />
      {dedicated && <RelatedViews view={view} />}
      {(building || site) && <ViewSelector view={view} mode={mode} onMode={onMode} />}
      <div className="actions">
        {(walk || Object.hasOwn(studies, view)) && (
          <Button
            variant="ghost"
            id="returnView"
            aria-label={exit}
            title={exit}
            className="gap-1 px-2 text-[13px] text-primary"
            onClick={onExit}
          >
            <ArrowLeft />
            {walk ? (
              'Exit Walk'
            ) : (
              <>
                <span className="min-[1200px]:hidden">Building</span>
                <span className="hidden min-[1200px]:inline">Return to building</span>
              </>
            )}
          </Button>
        )}
        <div className="viewer-tools">
          {(building || site) && (
            <Button
              id={capture}
              variant="ghost"
              size="icon"
              aria-label="Capture image"
              title="Save image"
            >
              <Camera />
            </Button>
          )}
          <Fullscreen compact={false} />
        </div>
        {!site && !dedicated && <ViewerGuide view={view} name={nameOf(view)} />}
        <Picker
          id="studyMenu"
          title="Explore Eco Campus"
          description={'Current view · ' + nameOf(view)}
          trigger={
            <Button id="studies" variant="secondary" className="gap-2 px-3">
              <Menu />
              Menu
            </Button>
          }
        >
          <DestinationGroup label="Places" items={places} view={active} />
          <DestinationGroup label="Studies" items={studies} view={view} />
          <div className="mobile-tools">
            {(building || site) && (
              <SheetClose asChild>
                <Button variant="ghost" onClick={() => document.getElementById(capture)?.click()}>
                  <Camera />
                  Save image
                </Button>
              </SheetClose>
            )}
            <Fullscreen compact />
          </div>
        </Picker>
      </div>
    </>
  )
}

export function mountHeader(view: string, actions: HeaderActions) {
  const header = document.querySelector('header')!
  const root = createRoot(header)
  let page: string | undefined
  let selected: Mode | undefined
  function update(next: string, mode?: Mode) {
    if (page === next && selected === mode) return
    page = next
    selected = mode
    document.title = 'Eco Campus · ' + nameOf(next)
    header.dataset.page = next
    flushSync(() => root.render(<ViewerHeader view={next} mode={mode} {...actions} />))
  }
  update(view)
  return { update, dispose: () => root.unmount() }
}
