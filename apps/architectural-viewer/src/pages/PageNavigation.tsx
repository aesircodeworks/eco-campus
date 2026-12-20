import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router'
import { Layers, ChevronDown, ChevronLeft, ChevronRight, Delete, Ellipsis, Search, Tag, X } from 'lucide-react'
import { levelIdentities, levelsForFacility, siteIdentity, type SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import type { View } from '@aesircodeworks/eco-campus/view'
import { selectedChoice, viewChoices, viewURL } from './views'
import type { Walk } from './walk'
import { Logo } from '../components/Logo'
import { DefaultViewScene } from './DefaultViewScene'
import { PageList } from './PageList'
import { ancestors, childPages, childRank, groupStart, pageURL, returningChild, searchPages } from './navigation'
import { rankOf } from './register'
import './navigation.css'

function subscribe(notify: () => void) {
  window.addEventListener('resize', notify)
  return () => window.removeEventListener('resize', notify)
}

// Allow room for a Reference Code, a wrapped name and both paging controls.
function stripColumns() {
  const width = window.innerWidth
  return width >= 1024 ? 5 : width >= 840 ? 4 : width >= 665 ? 3 : 0
}

function PageSearch({ close }: { close: () => void }) {
  const [query, setQuery] = useState('')
  const results = searchPages(query)
  const input = useRef<HTMLInputElement>(null)
  const hasQuery = !!query.trim()
  const panel = useRef<HTMLDivElement>(null)

  // Phone keyboards can shrink the visual viewport without resizing the page.
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const element = panel.current!
    const fit = () => element.style.setProperty('--search-height', viewport.height + 'px')
    fit()
    viewport.addEventListener('resize', fit)
    return () => viewport.removeEventListener('resize', fit)
  }, [])
  return (
    <div ref={panel} className="page-search" role="search" aria-label="Pages">
      <div className="page-query">
        <div className="page-field">
          <Search size={20} />
          <input
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            ref={input}
            aria-label="Search all Pages by name or Reference Code"
            placeholder="Search by name or code"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'ArrowDown' || (hasQuery && event.key === 'Enter')) {
                const first = event.currentTarget.closest('[role=search]')?.querySelector('a')
                if (event.key === 'Enter') first?.click()
                else first?.focus()
              }
            }}
          />
          {query && (
            <button aria-label="Clear search" onClick={() => {
              setQuery('')
              input.current?.focus()
            }}>
              <Delete />
            </button>
          )}
        </div>
        <button aria-label="Close search" onClick={close}><X /></button>
      </div>
      <div role="status" className="page-kicker">
        {hasQuery ? results.length + (results.length === 1 ? ' result' : ' results') : 'Zones'}
      </div>
      <PageList key={query} label="Page results">
        {results.length === 0 && <p>No Pages found. Try a name or Reference Code.</p>}
        {results.map((entity) => (
          <Link
            className="page-result"
            to={pageURL(entity)}
            key={entity.identifier}
            onClick={close}
          >
            <strong>{entity.name}</strong>
            <span className="page-code">{entity.referenceCode}</span>
            {hasQuery && (
              <small>{[rankOf(entity), ...ancestors(entity).map((item) => item.name)].join(' · ')}</small>
            )}
          </Link>
        ))}
      </PageList>
    </div>
  )
}

function ViewPicker({ view, close }: { view: View; close: () => void }) {
  const options = viewChoices(view.entityIdentifier)
  const choice = selectedChoice(view)
  const entity = levelIdentities[view.entityIdentifier]
  const levels = entity ? levelsForFacility(entity.facilityIdentifier) : []
  const r = view.representation
  return (
    <div className="page-search view-picker">
      <div className="view-title">
        <strong>Representation</strong>
        <button autoFocus aria-label="Close representations" onClick={close}><X /></button>
      </div>
      <PageList label="Representations">
        {options.map((option) => (
          <Link
            key={option.name}
            to={viewURL(option.view)}
            aria-current={option === choice ? 'true' : undefined}
            onClick={close}
          >
            {option.name}
          </Link>
        ))}
        {levels.length > 1 && levels.some((level) => level.identifier !== view.entityIdentifier &&
          viewChoices(level.identifier).some((item) => item.name === choice?.name)) && (
          <>
            <div className="page-kicker">Switch Level</div>
            {levels.map((level) => {
              const options = viewChoices(level.identifier)
              const match = options.find((item) => item.name === choice?.name)
              // Never carry a cutting elevation or a Walkthrough endpoint
              // into another Level. Use only that Level's own validated View.
              if (!match) return null
              const next = r.kind === 'axonometric'
                ? { ...match.view, representation: r } : match.view
              return (
                <Link key={level.identifier} to={viewURL(next)} onClick={close}
                  aria-current={level.identifier === view.entityIdentifier ? 'page' : undefined}>
                  {level.name}<span className="page-code">{level.referenceCode}</span>
                </Link>
              )
            })}
          </>
        )}
      </PageList>
    </div>
  )
}

function Crumbs({ path, columns }: { path: SpatialIdentity[]; columns: number }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const parent = path.at(-1)
  if (!parent) return null
  if (!columns)
    return (
      <Link className="page-up" to={pageURL(parent)}>
        <ChevronLeft size={22} />{parent.name}
      </Link>
    )

  // The mark already leads to the Site. Keep the immediate parent visible.
  const trail = path.slice(1)
  const hidden = trail.slice(0, -Math.max(1, columns - 3))
  return (
    <div className="page-crumbs">
      {hidden.length > 0 && (
        <div
          className="page-more"
          onMouseDown={(event) => {
            // Safari can blur the toggle with no relatedTarget before a link's
            // click. Keep focus inside until activation, preserving keyboard Tab.
            if (event.button === 0) event.preventDefault()
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false)
              toggle.current?.focus()
            }
          }}
        >
          <button
            ref={toggle}
            aria-label="Earlier ancestors"
            aria-expanded={open}
            onClick={() => {
              toggle.current?.focus()
              setOpen(!open)
            }}
          >
            <Ellipsis />
          </button>
          {open && (
            <div>
              {hidden.map((item) => (
                <Link key={item.identifier} to={pageURL(item)}>{item.name}</Link>
              ))}
            </div>
          )}
        </div>
      )}
      {trail.slice(hidden.length).map((item) => (
        <Link key={item.identifier} to={pageURL(item)}>{item.name}</Link>
      ))}
    </div>
  )
}

function SheetHandle({ expanded, change }: { expanded: boolean; change: (value: boolean) => void }) {
  const start = useRef<number | null>(null)
  const dragged = useRef(false)
  return (
    <button
      className="page-grip"
      aria-label={expanded ? 'Collapse sheet' : 'Expand sheet'}
      aria-expanded={expanded}
      onPointerDown={(event) => {
        start.current = event.clientY
        dragged.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerCancel={() => { start.current = null }}
      onPointerUp={(event) => {
        if (start.current === null) return
        const delta = event.clientY - start.current
        start.current = null
        dragged.current = Math.abs(delta) > 20
        if (dragged.current) change(delta < 0)
      }}
      onClick={(event) => {
        if (!dragged.current || event.detail === 0) change(!expanded)
      }}
    />
  )
}

export type Preferences = { expanded: boolean; labels: boolean }

export function PageNavigation({
  entity,
  view,
  walk,
  previous,
  preferences,
  change,
  onUnavailable,
  children,
}: {
  entity: SpatialIdentity
  view: View
  walk?: Walk
  previous?: SpatialIdentity
  preferences: Preferences
  change: (value: Preferences) => void
  onUnavailable: (lost: boolean) => void
  children?: ReactNode
}) {
  const [recent] = useState(() => returningChild(entity, previous))
  const path = ancestors(entity)
  const items = childPages(entity)
  const columns = useSyncExternalStore(subscribe, stripColumns)
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex((e) => e.identifier === recent)))
  const [all, setAll] = useState(false)
  const [panel, setPanel] = useState<'search' | 'views' | null>(null)
  const search = panel !== null
  const picker = useRef<HTMLButtonElement>(null)
  const [hot, setHot] = useState('')
  const [visible, setVisible] = useState<string[]>([])
  const updateVisible = useCallback((ids: string[]) => {
    setVisible((old) => old.join() === ids.join() ? old : ids)
  }, [])
  const opener = useRef<HTMLButtonElement>(null)
  const band = useRef<HTMLDivElement>(null)
  const focus = useRef<number | null>(null)
  const grouped = columns > 0 && items.length > columns
  const grid = grouped && all
  const start = grouped ? groupStart(index, columns) : 0
  const shown = grouped && !grid ? items.slice(start, start + columns) : items
  const end = start + shown.length
  const rank = items.length ? childRank(items[0]) : ''
  const { expanded, labels } = preferences
  const collapsed = !columns && !expanded
  const first = items[index]?.identifier
  const hasModel = !children
  const onScreen = items.filter((item) => visible.includes(item.identifier))
  const labelled = columns && !grid ? shown : onScreen.length ? onScreen : items.slice(0, 3)
  const close = () => {
    const button = panel === 'views' ? picker : opener
    setPanel(null)
    requestAnimationFrame(() => button.current?.focus())
  }

  useLayoutEffect(() => {
    if (focus.current === null) return
    band.current?.querySelector<HTMLElement>('[data-index="' + focus.current + '"]')?.focus()
    focus.current = null
  }, [index, start])

  function step(event: KeyboardEvent<HTMLAnchorElement>, current: number) {
    const next = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current - (columns || 1),
      ArrowDown: current + (columns || 1),
      Home: 0,
      End: items.length - 1,
    }[event.key]
    if (next === undefined || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    if (next < 0 || next >= items.length) return
    if (next === index) band.current?.querySelector<HTMLElement>('[data-index="' + next + '"]')?.focus()
    else {
      focus.current = next
      setIndex(next)
    }
  }

  const brand = (
    <Link
      className="page-brand"
      to={path.length ? pageURL(siteIdentity) : '/'}
      aria-label={path.length ? 'Eco Campus Site' : 'Eco Campus home'}
    >
      <Logo />
      <span>Eco Campus</span>
    </Link>
  )

  return (
    <>
      <div
        className={'page-nav ' + (columns ? 'page-desktop' : 'page-mobile')}
        role="navigation"
        aria-label="Explore Pages"
        data-root={!path.length}
        data-search={search}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            if (search) close()
            else if (grid) setAll(false)
          }
        }}
      >
        {!columns && brand}
        <div className="page-panel" inert={search}>
          {!columns && rank && (
            <SheetHandle expanded={expanded} change={(value) => change({ ...preferences, expanded: value })} />
          )}
          <div className="page-mast">
            {columns > 0 && brand}
            <Crumbs path={path} columns={columns} />
            <div className="page-current" aria-current="page">
              <h2 aria-live="polite">{entity.name}</h2>
              <span className="page-code">{entity.referenceCode}</span>
            </div>
            <div className="page-tools">
              <button
                ref={picker}
                aria-label="Choose representation"
                aria-expanded={panel === 'views'}
                title={selectedChoice(view)?.name ?? 'Choose representation'}
                onClick={() => setPanel('views')}
              >
                <Layers />
              </button>
              {rank && hasModel && !walk && view.representation.kind !== 'perspective' && (
                <button
                  aria-label="Model labels"
                  title="Model labels"
                  aria-pressed={labels}
                  onClick={() => change({ ...preferences, labels: !labels })}
                >
                  <Tag />
                </button>
              )}
              <button ref={opener} aria-label="Search all Pages" title="Search all Pages" onClick={() => setPanel('search')}>
                <Search />
              </button>
            </div>
          </div>
          {rank && (
            <div
              className="page-band"
              data-grid={grid}
              ref={band}
              hidden={collapsed}
              style={{ '--columns': Math.min(columns || 1, items.length) } as CSSProperties}
            >
              <div className="page-count">
                <div aria-live="polite">
                  <div className="page-kicker">{rank}</div>
                  {columns > 0 && <span>{grouped && !grid ? start + 1 + '–' + end + ' of ' : ''}{items.length}</span>}
                </div>
                {grouped && (
                  <button
                    aria-label={(grid ? 'Collapse ' : 'Show all ') + rank}
                    aria-expanded={grid}
                    onClick={() => setAll(!all)}
                  >
                    <ChevronDown />
                  </button>
                )}
              </div>
              {grouped && !grid && (
                <button aria-label={'Previous ' + rank} disabled={!start} onClick={() => setIndex(start - columns)}>
                  <ChevronLeft />
                </button>
              )}
              <PageList label={rank} reveal={grid || (!columns && expanded) ? first : undefined} onVisible={updateVisible}>
                {shown.map((item, i) => {
                  const pos = grid ? i : start + i
                  const id = item.identifier
                  return (
                    <Link
                      key={id}
                      to={pageURL(item)}
                      className="page-entry"
                      data-index={pos}
                      data-child={id}
                      data-recent={id === recent}
                      data-hot={id === hot}
                      onKeyDown={(event) => step(event, pos)}
                      onMouseEnter={() => setHot(id)}
                      onMouseLeave={() => setHot('')}
                      onFocus={() => setHot(id)}
                      onBlur={() => setHot('')}
                    >
                      <strong>{item.name}</strong>
                      <span className="page-code">{item.referenceCode}</span>
                    </Link>
                  )
                })}
              </PageList>
              {grouped && !grid && (
                <button aria-label={'Next ' + rank} disabled={end === items.length} onClick={() => setIndex(start + columns)}>
                  <ChevronRight />
                </button>
              )}
            </div>
          )}
        </div>
        {panel === 'views' && <ViewPicker view={view} close={close} />}
        {panel === 'search' && <PageSearch close={close} />}
      </div>
      {children ?? (
        <DefaultViewScene
          entity={entity}
          view={view}
          walk={walk}
          panelOpen={search}
          onUnavailable={onUnavailable}
          labelled={labels && !search ? labelled : []}
          hot={hot}
          highlight={setHot}
        />
      )}
    </>
  )
}
