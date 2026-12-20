import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { spatialIdentities } from '@aesircodeworks/eco-campus/core'
import type { Representation } from '@aesircodeworks/eco-campus/view'
import { ViewerHeader } from '../components/ViewerHeader'
import type { Resolution } from './resolver'
import { defaultResolver } from './release'
import type { activeBuild } from '../../scripts/page-release'
import { startWalk, viewingVisit, walkBuilding, type Walk } from './walk'
import { PageNavigation, type Preferences } from './PageNavigation'

declare const __PAGE_BUILD__: ReturnType<typeof activeBuild>
const pageResolver = defaultResolver(__PAGE_BUILD__)

const errors = {
  malformed: 'Invalid Page Address',
  unknownEntity: 'Unknown Entity',
  missingPage: 'Incomplete Page register',
  missingDefault: 'Missing Default View',
}

function representationName(r: Representation) {
  switch (r.kind) {
    case 'plan':
      return r.form === 'cut' ? 'Cut Plan · ' + r.cutElevationM + ' m' : 'Surface Plan'
    case 'elevationDrawing':
      return 'Elevation Drawing'
    default:
      return r.kind[0].toUpperCase() + r.kind.slice(1)
  }
}

// A Page can resolve before its renderer is verified. Report the requested
// View and the stage that stopped it without mounting a substitute scene.
function PageContent({ result }: { result: Resolution }) {
  if (result.kind !== 'resolved')
    return (
      <div role="alert">
        <h2 className="text-2xl font-bold">{errors[result.kind]}</h2>
        {'entity' in result && <p className="mt-2">{result.entity.name}</p>}
      </div>
    )
  const { view, assessment, address } = result
  return (
    <div>
      <p className="font-semibold">
        {'view' in address ? 'Exact Form' : 'Default View'} ·{' '}
        {representationName(view.representation)}
      </p>
      <p
        role={assessment.status === 'invalid' ? 'alert' : 'status'}
        className="mt-2 leading-relaxed text-muted-foreground"
      >
        {assessment.status === 'unverified'
          ? assessment.stage === 'geometry'
            ? 'This viewer can identify the Page. Drawing the requested View still requires geometry verification.'
            : 'Rendering or movement is awaiting verification.'
          : assessment.status + ' · ' + assessment.reason}
      </p>
    </div>
  )
}

export function Component() {
  const location = useLocation()
  const navigate = useNavigate()
  // Browsers omit empty delimiters from location.search and location.hash.
  // Read the original spelling again on POP as well as same-Page View changes.
  const raw = useMemo(() => window.location.href.slice(window.location.origin.length), [location])
  const result = useMemo(() => pageResolver.resolveURL(raw), [raw])
  const entity = 'entity' in result ? result.entity : undefined
  const resolved = result.kind === 'resolved' ? result : undefined
  const [preferences, change] = useState<Preferences>({ expanded: true, labels: true })
  const [previous, setPrevious] = useState<typeof entity>()
  useLayoutEffect(() => setPrevious(entity), [entity])
  const title = entity?.name ?? 'Page Address'
  useLayoutEffect(() => {
    document.title = 'Eco Campus · ' + title
    if (resolved && resolved.assessment.status !== 'invalid' && raw !== resolved.canonicalURL)
      void navigate(resolved.canonicalURL, { replace: true })
  }, [navigate, raw, resolved, title])
  return (
    <>
      {!resolved && (
        <header data-page="entity">
          <ViewerHeader view="entity" pageTitle={entity?.referenceCode ?? 'Page Address'} />
        </header>
      )}
      <PageBody
        key={resolved?.assessment.status === 'valid' &&
          ['axonometric', 'exploded'].includes(resolved.view.representation.kind)
          ? resolved.entity.identifier + resolved.view.representation.kind
          : resolved?.canonicalURL ?? raw}
        result={result}
        title={title}
        previous={previous}
        preferences={preferences}
        change={change}
      />
    </>
  )
}

function PageBody({ result, title, previous, preferences, change }: {
  result: Resolution
  title: string
  previous?: (typeof spatialIdentities)[string]
  preferences: Preferences
  change: (value: Preferences) => void
}) {
  const [unavailable, setUnavailable] = useState(false)
  const entity = 'entity' in result ? result.entity : undefined
  const initial = result.kind === 'resolved' ? result : undefined
  const [walk, setWalk] = useState<Walk | null>()
  const request = initial?.assessment.reason === 'Navigation evaluation' &&
    initial.view.representation.kind === 'walkthrough' ? initial.view.representation : undefined
  useEffect(() => {
    if (!request) return
    let building: ReturnType<typeof walkBuilding> | undefined
    const frame = requestAnimationFrame(() => {
      try {
        building = walkBuilding()
        setWalk(startWalk(building.model, building.mesh, request, viewingVisit()) ?? null)
      } catch (error) {
        console.error(error)
        setUnavailable(true)
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      building?.model.dispose()
    }
  }, [request])
  // Only the live runtime can promote a verified Walkthrough to available.
  const resolved = useMemo(() => {
    if (!initial || !request || walk === undefined) return initial
    const live = defaultResolver(__PAGE_BUILD__, () => ({ available: !!walk }))
      .resolveAddress(initial.address)
    return live.kind === 'resolved' ? live : initial
  }, [initial, request, walk])
  const notice = (
    <section className="m-auto w-full max-w-lg overflow-auto rounded-2xl bg-background p-6 shadow-sm sm:p-9">
      {request && walk === undefined && !unavailable
        ? <p role="status">Checking walkable space…</p>
        : <PageContent result={resolved ?? result} />}
    </section>
  )
  return (
    <main
      id="viewer"
      aria-label={title}
      data-entity={entity?.identifier}
      data-code={entity?.referenceCode}
      data-resolution={result.kind}
      data-status={unavailable ? 'unverified' : resolved?.assessment.status}
      data-stage={resolved?.assessment.stage}
      data-representation={resolved?.view.representation.kind}
      data-form={resolved?.view.representation.kind === 'plan' ? resolved.view.representation.form : undefined}
      className={resolved ? 'page-viewer' : 'grid overflow-auto p-5 select-text'}
    >
      {resolved ? (
        <PageNavigation
          entity={resolved.entity}
          view={resolved.view}
          walk={walk ?? undefined}
          previous={previous}
          preferences={preferences}
          change={change}
          onUnavailable={setUnavailable}
        >
          {resolved.assessment.status === 'valid' ? null : notice}
        </PageNavigation>
      ) : notice}
    </main>
  )
}
