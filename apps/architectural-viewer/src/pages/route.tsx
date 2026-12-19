import { useLayoutEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { spatialIdentities } from '@aesircodeworks/eco-campus/core'
import type { Representation } from '@aesircodeworks/eco-campus/view'
import { ViewerHeader } from '../components/ViewerHeader'
import { rankOf } from './register'
import type { Resolution } from './resolver'
import { defaultResolver } from './release'
import type { activeBuild } from '../../scripts/page-release'
import { DefaultViewScene } from './DefaultViewScene'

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
  const { entity, view, assessment, address } = result
  const ancestors = entity.spatialAddress.slice(0, -1).map((id) => spatialIdentities[id].name)
  return (
    <>
      <div className="mb-3 text-sm font-semibold text-primary">
        {rankOf(entity)} · {entity.referenceCode}
      </div>
      <h2 className="text-3xl leading-tight font-bold tracking-tight">{entity.name}</h2>
      {ancestors.length > 0 && (
        <p className="mt-2 leading-relaxed text-muted-foreground">{ancestors.join(' / ')}</p>
      )}
      <div className="mt-6 border-0 border-t border-solid border-[#dce5df] pt-5">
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
    </>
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
  const title = entity?.name ?? 'Page Address'
  useLayoutEffect(() => {
    document.title = 'Eco Campus · ' + title
    if (resolved && resolved.assessment.status !== 'invalid' && raw !== resolved.canonicalURL)
      void navigate(resolved.canonicalURL, { replace: true })
  }, [navigate, raw, resolved, title])
  return (
    <>
      <header data-page="entity">
        <ViewerHeader view="entity" pageTitle={entity?.referenceCode ?? 'Page Address'} />
      </header>
      <PageBody key={resolved?.canonicalURL ?? raw} result={result} title={title} />
    </>
  )
}

function PageBody({ result, title }: { result: Resolution; title: string }) {
  const [unavailable, setUnavailable] = useState(false)
  const entity = 'entity' in result ? result.entity : undefined
  const resolved = result.kind === 'resolved' ? result : undefined
  const renderable = resolved?.assessment.status === 'valid'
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
      className={renderable ? 'flex flex-col bg-[#e8ecea]' : 'grid overflow-auto p-5 select-text'}
    >
      {renderable ? (
        <DefaultViewScene onUnavailable={setUnavailable} entity={resolved.entity} />
      ) : (
        <section className="m-auto w-full max-w-lg rounded-2xl bg-background p-6 shadow-sm sm:p-9">
          <PageContent result={result} />
        </section>
      )}
    </main>
  )
}
