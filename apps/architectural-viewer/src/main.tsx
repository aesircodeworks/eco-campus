import { requireFacilityIdentity } from '@aesircodeworks/eco-campus'
import './styles/ui.css'
import './styles/home.css'
import './styles/climate.css'
import './styles/water.css'
import './styles/energy.css'
import './styles/lighting.css'
import './expansion/explorer.css'
import './expansion/terrain.css'
import './safety/safety.css'
import './stormwater/storm.css'
import './electrical/electrical.css'
import './coordination/study.css'
import './styles/navigation.css'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  replace,
  useLoaderData,
  useLocation,
  useNavigate,
  useParams,
  type LoaderFunctionArgs,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'
import type { Mode } from '@aesircodeworks/eco-campus/core'
import { ViewerHeader, nameOf } from './components/ViewerHeader'
import { ControlsContext, createControls, Panel, Readout } from './components/Controls'
import { canTransition } from './components/ViewLink'
import { isBuilding, reviewPage, studies, views, viewPath } from './routes'
import type { startBuilding } from './building'

// Load the scene before the router commits the new screen. This keeps the
// previous canvas alive during downloads and view transitions.
async function loadScene({ params }: LoaderFunctionArgs) {
  const view = params.view
  if (!view) {
    const { Overview, home } = await import('./home')
    return { kind: 'home', Surface: Overview, start: home } as const
  }
  if (isBuilding(view)) {
    const [{ Building }, { startBuilding }] = await Promise.all([
      import('./components/Building'),
      import('./building'),
    ])
    return { kind: 'building', Surface: Building, start: startBuilding } as const
  }
  if (Object.hasOwn(studies, view)) {
    const { CoordinationStudy, coordinationViewer } = await import('./coordination/viewer')
    return { kind: 'review', Surface: CoordinationStudy, start: coordinationViewer } as const
  }
  if (view === 'expansion' || view === 'terrain') {
    const { Site, explorer } = await import('./expansion/explorer')
    return { kind: 'site', Surface: Site, start: explorer } as const
  }
  if (view === 'dome') {
    const { DomeStudy, domeViewer } = await import('./dome/viewer')
    return { kind: 'dome', Surface: DomeStudy, start: domeViewer } as const
  }
  if (view === 'safety') {
    const { SafetyStudy, safetyViewer } = await import('./safety/viewer')
    return { kind: 'safety', Surface: SafetyStudy, start: safetyViewer } as const
  }
  if (view === 'electrical') {
    const { ElectricalStudy, electricalViewer } = await import('./electrical/viewer')
    return { kind: 'electrical', Surface: ElectricalStudy, start: electricalViewer } as const
  }
  if (view === 'stormwater') {
    const { StormwaterStudy, stormViewer } = await import('./stormwater/viewer')
    return { kind: 'stormwater', Surface: StormwaterStudy, start: stormViewer } as const
  }
  throw replace('/')
}
type SceneModule = Awaited<ReturnType<typeof loadScene>>

function sceneInfo(page: string) {
  switch (page) {
    case 'home':
      return {
        classes: ['home'],
        title: 'Campus overview',
        description:
          'Central campus in 3D. Drag or use arrow keys to orbit. Scroll or pinch to zoom.',
      }
    case 'expansion':
    case 'terrain':
      return {
        classes: ['mp'],
        title: nameOf(page),
        description:
          'Expanded site. Drag to orbit, right drag to pan, scroll to zoom. Select a place or use the site index.',
      }
    case 'dome':
      return {
        classes: ['sp-body', 'dome-body'],
        title: requireFacilityIdentity('B07').referenceCode + ' · ' + nameOf(page),
        description:
          'Drag or use the arrow keys to look around. Plus and minus zoom. Home fits the view.',
      }
    case 'safety':
      return {
        classes: ['sp-body'],
        title: 'Tree building safety study',
        description:
          'White model. Drag to orbit, scroll to zoom. Use arrow keys to rotate and Home to fit.',
      }
    case 'electrical':
      return {
        classes: ['sp-body', 'el-body'],
        title: 'Tree building electrical study',
        description:
          'Drag to orbit. Arrow keys rotate. Plus and minus zoom. Home fits the building.',
      }
    case 'stormwater':
      return {
        classes: ['sp-body', 'sw-body'],
        title: 'Stormwater study',
        description: 'Drag to orbit or use arrow keys. Plus and minus zoom. Home fits the view.',
      }
    case 'coordination':
    case 'campus-review':
      return {
        classes: ['sp-body', 'co-body'],
        title: nameOf(page),
        description: nameOf(page) + ' white model. Press Home to fit the view.',
      }
    default:
      return {
        classes: [],
        title: 'Interactive campus model',
        description:
          '3D white model. Choose a floor and select a space to inspect it. Press question mark for controls.',
      }
  }
}

function App() {
  const sceneModule = useLoaderData<SceneModule>()
  const { view = 'home' } = useParams()
  const level = useRef(0)
  // Floor changes update the current history entry, while a new view gets its own.
  const saved = useLocation().state?.level
  return (
    <Viewer
      key={sceneModule.kind === 'building' ? 'building' : view}
      view={view}
      sceneModule={sceneModule}
      level={level}
      restoredLevel={saved}
    />
  )
}
function Viewer({
  view,
  sceneModule,
  level,
  restoredLevel,
}: {
  view: string
  sceneModule: SceneModule
  level: RefObject<number>
  restoredLevel?: number
}) {
  const navigate = useNavigate()
  const [ui] = useState(createControls)
  const [initial] = useState(view)
  const [mode, setMode] = useState<Mode>()
  const [error, setError] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<HTMLElement>(null)
  const building = useRef<ReturnType<typeof startBuilding> | null>(null)
  const current = useRef(initial)
  const saved = useRef(restoredLevel)
  const { Surface } = sceneModule
  const page = sceneModule.kind === 'review' ? reviewPage(initial) : view
  const [info] = useState(() => sceneInfo(page))
  useLayoutEffect(() => {
    document.title = 'Eco Campus · ' + nameOf(page)
  }, [page])
  useLayoutEffect(() => {
    const scene = canvas.current!,
      container = viewer.current!
    document.body.classList.add(...info.classes)
    const events = new AbortController()
    function changed(next: string, floor: number, camera: Mode) {
      if (
        events.signal.aborted ||
        window.location.pathname.replace(/\/+$/, '') !== viewPath(current.current)
      )
        return
      level.current = floor
      setMode(camera)
      const same = next === current.current
      if (same && saved.current === floor) return
      current.current = next
      saved.current = floor
      void navigate(
        same
          ? { pathname: window.location.pathname, search: window.location.search }
          : viewPath(next),
        {
          replace: same,
          state: { level: floor },
          flushSync: true,
        },
      )
    }
    let dispose: (() => void) | undefined
    try {
      const args = [ui, scene, container] as const
      if (sceneModule.kind === 'site')
        dispose = sceneModule.start(
          ...args,
          initial === 'terrain',
          events.signal,
          () => void navigate('/interior', { viewTransition: canTransition() }),
        )
      else if (sceneModule.kind === 'review') dispose = sceneModule.start(...args, initial)
      else if (sceneModule.kind !== 'building') dispose = sceneModule.start(...args)
      else {
        building.current = sceneModule.start(
          ui,
          scene,
          saved.current ?? (initial === 'interior' ? level.current : undefined),
          initial,
          events.signal,
          changed,
        )
        dispose = building.current.dispose
      }
    } catch (cause) {
      events.abort()
      console.error(cause)
      setError(true)
    }
    return () => {
      events.abort()
      dispose?.()
      building.current = null
      document.body.classList.remove(...info.classes)
    }
  }, [info, initial, level, navigate, sceneModule, ui])
  useLayoutEffect(() => {
    if (current.current !== view) {
      current.current = view
      saved.current = restoredLevel
      building.current?.visit(view, restoredLevel)
    }
  }, [view, restoredLevel])
  const busy = (
    <Panel id="loading" role="status">
      <div />
      <span>
        <Readout name="loading">Building Eco Campus…</Readout>
      </span>
    </Panel>
  )
  return (
    <ControlsContext.Provider value={ui}>
      <header data-page={page}>
        <ViewerHeader
          view={page}
          mode={mode ?? views[view]}
          onMode={(mode) => building.current?.mode(mode)}
          onExit={() => {
            if (building.current) building.current.exit()
            else void navigate('/interior', { viewTransition: canTransition() })
          }}
          onCapture={() => {
            if (building.current) building.current.capture()
            else ui.get('mp-capture').onClick?.()
          }}
        />
      </header>
      <main
        ref={viewer}
        id="viewer"
        data-mode={sceneModule.kind === 'building' ? undefined : initial}
        aria-label={info.title}
      >
        {error ? (
          <div id="loading" role="alert" className="px-5 text-center">
            The model needs WebGL 2. Enable hardware acceleration and reopen this page in a current
            browser.
          </div>
        ) : (
          <>
            <Surface view={view}>
              <canvas ref={canvas} id="scene" tabIndex={0} aria-label={info.description} />
              {initial === 'home' && busy}
            </Surface>
            <Panel id="toast" role="status" hidden>
              <Readout name="toast" />
            </Panel>
            {initial !== 'home' && busy}
          </>
        )}
      </main>
    </ControlsContext.Provider>
  )
}

const router = createBrowserRouter([
  {
    path: '/:view?',
    Component: App,
    loader: loadScene,
    shouldRevalidate: ({ currentParams, nextParams }) =>
      currentParams.view !== nextParams.view &&
      !(isBuilding(currentParams.view ?? '') && isBuilding(nextParams.view ?? '')),
    hydrateFallbackElement: (
      <div id="loading" role="status">
        Loading Eco Campus…
      </div>
    ),
    errorElement: (
      <div role="alert" className="p-5 text-center">
        Couldn’t load this view. <a href="/">Return to Home</a>
      </div>
    ),
  },
  { path: '*', loader: () => replace('/') },
])
createRoot(document.getElementById('root')!).render(
  <RouterProvider router={router} useTransitions={false} />,
)
