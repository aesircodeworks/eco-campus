import { requireFacilityIdentity } from '@aesircodeworks/eco-campus'
import type { ReactNode } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  Box,
  Eye,
  Leaf,
  Map as PlanIcon,
  Orbit,
  Pause,
  Play,
  Projector,
  RotateCcw,
} from 'lucide-react'
import {
  changeover,
  createDomeFitOut,
  createDomeRig,
  createDomePlanting,
  studyDomePlanting,
  gardenSchedule,
  domeAudience,
  domeScenes,
  studyDomePresentation,
  createDomeTransport,
  createPresentationDome,
  domeLayout,
  domePlan,
  domeRouteTable,
  seatTransfers,
  transferFrame,
  studyDomeAccess,
  type DomeLayout,
  type DomeStudyResult,
} from '@aesircodeworks/eco-campus/destination'
import { StudyBoard, StudyStage } from '@/components/Study'
import { Panel, Readout, type Controls } from '@/components/Controls'
import { ViewLink } from '@/components/ViewLink'
import { button, pair, rows, eyebrow } from '../coordination/ui'
import { studio } from '../rendering/studio'
import { projection } from './projection'
import { AccessDrawing, AccessPanel, type AccessSelection } from './Access'
import { TransferDrawing, TransferPanel } from './Transfers'
import { MediaPanel, mediaExports, startMedia, type MediaSelection, type Section } from './Media'
import { MediaDrawing } from './MediaDrawing'
import { PlantingPanel, plantingFiles, startPlanting, type PlantingSelection } from './Planting'
import { PlantingDrawing } from './PlantingDrawing'
import './dome.css'

const facility = requireFacilityIdentity('B07')

export function DomeStudy({ children }: { children: ReactNode }) {
  return (
    <>
      <StudyBoard
        title={facility.name}
        icon={Orbit}
        action={button('reset', '', undefined, 'Reset dome', RotateCcw)}
        tabs={
          <>
            {button('garden', 'Garden', true, undefined, Leaf)}
            {button('show', 'Presentation', false, undefined, Projector)}
            {button('access', 'Access', false)}
          </>
        }
        footer={
          <>
            <span>P12.4 · Garden</span>
            <ViewLink view="campus-review">Campus review ↗</ViewLink>
          </>
        }
      >
        <Panel id="domeStory" className="dome-story" aria-live="polite">
          <Readout name="story" />
        </Panel>
        <Panel id="shellControls" className="sp-gates" role="group" aria-label="Dome shell">
          {button('cut', 'Cutaway', true)}
          {button('roof', 'Full shell', false)}
        </Panel>
        <Panel id="lookHint" className="sp-sub" hidden>
          Drag to look around or focus the view and use the arrow keys.
        </Panel>
        <Panel id="floorControls" className="sp-gates" role="group" aria-label="Floor layout">
          {button('seated', 'Seated', true)}
          {button('clear', 'Open floor', false)}
          <Panel as="span" id="moveControl" hidden>
            {button('moveChairs', 'Changeover', false)}
          </Panel>
        </Panel>
        <Readout name="accessPanel" />
        <Panel id="domeSummary">
          {pair('Diameter', domePlan.radius * 2 + ' m', 'Crown', domePlan.height + ' m')}
          <div>
            {eyebrow('Permanent garden')}
            {rows({
              'Curved beds': domePlan.garden.beds,
              'Bed width': (domePlan.garden.outer - domePlan.garden.inner).toFixed(2) + ' m',
              'Entry · E07': domePlan.portal + ' m',
            })}
          </div>
          <div>
            {eyebrow('Presentation floor')}
            {rows({
              'Stage diameter': domePlan.stage * 2 + ' m',
              'Guest limit': domePlan.seats,
              Hosts: domePlan.hosts,
            })}
          </div>
        </Panel>
      </StudyBoard>
      <StudyStage
        canvas={children}
        review
        camera={
          <>
            {button('orbit', '3D', true, '3D orbit', Box)}
            {button('plan', 'Plan', false, undefined, PlanIcon)}
            {button('inside', 'Inside', false, undefined, Eye)}
          </>
        }
      >
        <Panel id="domeRailControls" className="sp-float dome-rail">
          <Readout name="domeRail" />
        </Panel>
      </StudyStage>
    </>
  )
}

type View = 'orbit' | 'plan' | 'inside'
type Position = 'entry' | 'seat' | 'path'
const stations = {
  entry: [0, 1.62, 8.85, 0, 0.14],
  seat: [
    domePlan.seatRadius * Math.cos(domePlan.seatPitch / 2),
    1.24,
    -domePlan.seatRadius * Math.sin(domePlan.seatPitch / 2),
    -Math.PI / 2,
    0.34,
  ],
  path: [-5.98, 1.62, 0, -Math.PI / 2, 0.03],
} satisfies Record<Position, number[]>

export function domeViewer(ui: Controls, canvas: HTMLCanvasElement) {
  const stage = canvas.parentElement!
  const scene = new T.Scene()
  const light = studio(scene, canvas)
  const dome = createPresentationDome()
  // Isolated study frame: align the model's E07 axis with the bottom of the plan.
  dome.root.position.set(0, 0, 0)
  dome.root.rotation.set(-Math.PI / 2, 0, 0)
  scene.add(dome.root)
  const film = projection(dome)
  const gardenModel = dome.root.getObjectByName('B07 / Botanical garden')!
  let beds: PlantingSelection | undefined
  let planting: ReturnType<typeof createDomePlanting> | undefined
  let plantingReport: ReturnType<typeof studyDomePlanting> | undefined
  let bedFiles: ReturnType<typeof plantingFiles> | undefined
  let media: MediaSelection | undefined
  let section: Section | undefined
  let rig: ReturnType<typeof createDomeRig> | undefined
  let evidence: ReturnType<typeof studyDomePresentation> | undefined
  let files: ReturnType<typeof mediaExports> | undefined
  function selected(s: MediaSelection) {
    return evidence!.find((r) => r.layout === s.layout && r.id === s.person)!
  }
  let access = false
  let layout: DomeLayout = 'seated'
  let selection: AccessSelection = {
    condition: 'normal',
    target: 'Garden loop',
    direction: 'outward',
  }
  const reports = new Map<DomeLayout, DomeStudyResult>()
  let transfer:
    | {
        model: ReturnType<typeof createDomeTransport>
        position: number
        playing: boolean
        reverse: boolean
        last: number
      }
    | undefined
  let furniture: ReturnType<typeof createDomeFitOut> | undefined
  let arrangementKey = ''
  let planDrawing: ((scale: number) => ReactNode) | undefined
  const ortho = new T.OrthographicCamera(-12, 12, 12, -12, 0.1, 140)
  const eyes = new T.PerspectiveCamera(76, 1, 0.04, 65)
  const orbit = new OrbitControls(ortho, canvas)
  orbit.minZoom = 0.72
  orbit.maxZoom = 6
  orbit.maxPolarAngle = 1.48
  orbit.enablePan = false
  const events = new AbortController()
  const { signal } = events
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let view: View = 'orbit',
    inspectBase = false,
    station: Position = 'entry',
    show = false,
    open = true,
    playing = false
  let yaw = 0,
    pitch = 0,
    frame = 0,
    previous = 0
  function render(time: number) {
    frame = 0
    if (signal.aborted) return
    if (playing && show && !document.hidden) {
      if (previous) film.seconds.value += Math.min(0.1, (time - previous) / 1000)
      previous = time
      redraw()
    } else previous = 0
    if (transfer?.playing && !document.hidden) {
      // Limit shadow and plan updates during the rehearsal on fast displays.
      if (transfer.last && time - transfer.last < 1000 / 30) return redraw()
      const dt = transfer.last ? Math.min(0.1, (time - transfer.last) / 1000) : 0
      transfer.last = time
      transfer.position = T.MathUtils.clamp(
        transfer.position + ((transfer.reverse ? -1 : 1) * dt) / 3,
        0,
        seatTransfers.length,
      )
      if (transfer.position === (transfer.reverse ? 0 : seatTransfers.length))
        transfer.playing = false
      drawTransfer()
      if (transfer.playing) redraw()
    }
    light.draw(view === 'inside' ? eyes : ortho, true, 14)
    if (planDrawing) {
      const w = stage.clientWidth,
        h = stage.clientHeight
      ui.content(
        'spHud',
        <g transform={`translate(${w / 2} ${h / 2})`}>
          {planDrawing((h * ortho.zoom) / (ortho.top - ortho.bottom))}
        </g>,
      )
    }
    canvas.dataset.ready = 'true'
  }
  function redraw() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(render)
  }
  function resize() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    const aspect = w / h
    const size = Math.max(12.1 / aspect, 12.1, (10 * h) / Math.max(1, h - 144))
    Object.assign(ortho, { left: -size * aspect, right: size * aspect, top: size, bottom: -size })
    ortho.updateProjectionMatrix()
    eyes.aspect = aspect
    eyes.updateProjectionMatrix()
    light.resize(w, h)
    redraw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  orbit.addEventListener('change', redraw)
  function look() {
    pitch = T.MathUtils.clamp(pitch, media ? -Math.PI / 2 : -1.38, media ? Math.PI / 2 : 1.48)
    eyes.rotation.set(pitch, -yaw, 0, 'YXZ')
    redraw()
  }
  function fit() {
    if (inspectBase) {
      inspectBase = false
      ortho.near = 0.1
      drawTransfer()
    }
    orbit.maxZoom = 6
    ortho.near = section ? 37.99 : 0.1
    if (view === 'inside') {
      const [x, y, z, a, b] = stations[station]
      eyes.position.set(x, station === 'seat' && layout === 'open' ? 1.62 : y, z)
      eyes.fov = 76
      eyes.updateProjectionMatrix()
      yaw = a
      pitch = b
      if (beds) {
        const angle = gardenSchedule[beds.index].mid
        eyes.position.set(5.64 * Math.cos(angle), 1.62, -5.64 * Math.sin(angle))
        yaw = Math.PI / 2 - angle
        pitch = -0.14
      }
      if (media) {
        const o = selected(media)
        const [u, v, w] = o.eye
        const [dx, dy, dz] = o.rays[media.sample].sample.at.map((n, i) => n - o.eye[i])
        eyes.position.set(u, w, -v)
        yaw = Math.atan2(dx, dy)
        pitch = Math.atan2(dz, Math.hypot(dx, dy))
      }
      look()
    } else {
      ortho.zoom = 1
      ortho.updateProjectionMatrix()
      orbit.target.set(0, view === 'plan' ? 0 : 2.4, 0)
      if (section) {
        orbit.target.set(0, 4.7, 0)
        ortho.position.set(section === 'entry' ? 38 : 0, 4.7, section === 'banks' ? 38 : 0)
      } else if (view === 'plan') ortho.position.set(0, 38, 0.001)
      else ortho.position.set(-14, 23, 30)
      orbit.maxPolarAngle = section ? Math.PI / 2 : 1.48
      orbit.update()
      redraw()
    }
  }
  function zoom(factor: number) {
    if (view === 'inside') {
      eyes.fov = T.MathUtils.clamp(eyes.fov / factor, 36, 100)
      eyes.updateProjectionMatrix()
    } else {
      ortho.zoom = T.MathUtils.clamp(ortho.zoom * factor, orbit.minZoom, orbit.maxZoom)
      ortho.updateProjectionMatrix()
    }
    redraw()
  }
  function drawTransfer() {
    if (!transfer) return
    const { position, reverse, playing, model } = transfer
    const frame = transferFrame(position, reverse)
    model.setFrame(frame, inspectBase)
    if (inspectBase) {
      // Keep the active pedal in frame while scrubbing. Cut the foreground
      // just before the carrier so planting never obscures the hardware.
      const {
        center: [x, y],
        angle,
      } = frame.active
      orbit.target.set(x, 0.25, -y)
      ortho.position.set(x - 8 * Math.cos(angle - 0.55), 2.25, -y + 8 * Math.sin(angle - 0.55))
      ortho.near = ortho.position.distanceTo(orbit.target) - 0.85
      ortho.updateProjectionMatrix()
      orbit.update()
    }
    ui.content('accessPanel', <TransferPanel {...{ frame, playing, reverse }} />)
    ui.content('spName', 'Chair ' + frame.move.id)
    planDrawing = view === 'plan' ? (scale) => <TransferDrawing {...{ frame, scale }} /> : undefined
    light.relight()
  }
  function stopTransfer() {
    if (!transfer) return
    transfer.model.dispose()
    transfer = undefined
    orbit.maxZoom = 6
    fit()
  }
  function updateAccess() {
    planDrawing = undefined
    ui.content('spHud', null)
    ui.show('domeStory', !access && !media && !beds)
    ui.show('domeSummary', !access && !media && !beds)
    ui.show('floorControls', !media && !beds)
    ui.show('moveControl', access)
    ui.show('inside', !access)
    ui.show('domeRailControls', !access && !media && !beds)
    ui.pressed('access', access)
    ui.pressed('moveChairs', selection.step !== undefined)
    dome.seating.visible = !access && !media && layout === 'seated'
    const key = media
      ? 'media-' + media.layout
      : access && !transfer
        ? layout + '-' + selection.step
        : ''
    if (key !== arrangementKey) {
      furniture?.dispose()
      furniture = undefined
      arrangementKey = key
    }
    if (beds) {
      const current = beds
      if (!planting) {
        planting = createDomePlanting(current.growth)
        dome.root.add(planting.root)
      }
      planting.pipes.visible = current.drawing === 'water' || view === 'orbit'
      for (const { bed, parts } of planting.displays)
        parts.Tool.visible = bed.index === current.index && view === 'orbit'
      ui.content(
        'accessPanel',
        <PlantingPanel
          selection={current}
          report={plantingReport!}
          files={bedFiles!}
          plan={view === 'plan'}
        />,
      )
      if (view === 'plan')
        planDrawing = (scale) => (
          <PlantingDrawing
            selection={current}
            report={plantingReport!}
            scale={scale}
            width={stage.clientWidth}
            height={stage.clientHeight}
          />
        )
      return
    }
    if (media) {
      const current = media
      const observer = selected(current)
      if (!furniture) {
        furniture = createDomeFitOut(domeAudience(current.layout), true)
        dome.root.add(furniture.root)
      }
      for (const node of furniture.root.children)
        node.visible = view !== 'inside' || node.name !== observer.id
      rig!.setScene(current.scene)
      ui.content(
        'accessPanel',
        <MediaPanel
          selection={current}
          observer={observer}
          section={section}
          all={evidence!}
          files={files!}
        />,
      )
      if (view === 'plan')
        planDrawing = (scale) => (
          <MediaDrawing selection={current} observer={observer} section={section} scale={scale} />
        )
      return
    }
    if (!access) {
      ui.content('accessPanel', null)
      return
    }
    if (transfer) return
    if (!reports.has(layout)) reports.set(layout, studyDomeAccess(layout))
    const study = reports.get(layout)!
    const { condition, step, direction, target } = selection
    const arrangement = step === undefined ? study.arrangement : domeLayout(layout, step)
    if (!furniture) {
      furniture = createDomeFitOut(arrangement)
      dome.root.add(furniture.root)
    }
    const data = domeRouteTable(study, condition)
    const row = data.find((r) => r.stop.name === target && r.direction === direction)!
    ui.set('previousStep', { disabled: step === 0 })
    ui.set('nextStep', { disabled: step === changeover.length - 1 })
    ui.content('accessPanel', <AccessPanel {...{ study, arrangement, row, data, selection }} />)
    if (view === 'plan')
      planDrawing = (scale) => <AccessDrawing {...{ arrangement, row, scale, step, condition }} />
  }
  function update() {
    updateAccess()
    const seated = layout === 'seated'
    const inside = view === 'inside',
      plan = view === 'plan'
    const detail = beds && (beds.drawing === 'section' || beds.drawing === 'service')
    orbit.enabled = !inside && !detail
    orbit.enableRotate = !plan
    dome.canopy.visible = !plan || !!section
    dome.front.visible = inside || !open || !!section
    const lighting = media && domeScenes[media.scene]
    film.show(lighting?.film ?? show)
    light.fill.intensity = lighting?.fill ?? (show ? 1.27 : 1.87)
    light.sun.intensity = lighting?.sun ?? (show ? 0.32 : 2.05)
    ;(scene.background as T.Color).set(media?.scene === 'loss' ? 0x283335 : 0xe8ecea)
    light.relight()
    ui.content(
      'spCode',
      beds
        ? 'P12.4 · ' + gardenSchedule[beds.index].zone
        : media
          ? 'P12.3 · ' + domeScenes[media.scene].name
          : access
            ? (selection.step === undefined ? 'P12.1' : 'P12.2') + ' · metres'
            : facility.referenceCode + ' · P12',
    )
    ui.content(
      'spName',
      beds
        ? 'Display ' + (beds.index + 1)
        : media
          ? media.equipment
            ? 'Equipment plan'
            : section === 'entry'
              ? 'E07 section'
              : section
                ? 'Banks section'
                : media.person + ' · ' + selected(media).rays[media.sample].sample.name
          : access
            ? selection.step !== undefined
              ? 'Changeover'
              : selection.condition === 'bothClosed'
                ? 'Exits closed'
                : selection.condition === 'closed'
                  ? 'E07 closed'
                  : selection.target
            : show
              ? 'Flying rivers'
              : 'Botanical ring',
    )
    ui.content(
      'story',
      show ? (
        <>
          <h3>Flying rivers</h3>
          <p>
            Follow the streams of moisture above the forest canopy. The river on the floor continues
            the projected landscape.
          </p>
          <div className="dome-play">
            {button(
              'play',
              playing ? 'Pause' : 'Play',
              undefined,
              undefined,
              playing ? Pause : Play,
            )}
            {button('restart', 'Replay', undefined, undefined, RotateCcw)}
          </div>
          <div className="dome-play">
            {button('avStudy', 'Sightlines, light & sound', undefined, undefined, Projector)}
          </div>
        </>
      ) : (
        <>
          <h3>Botanical ring</h3>
          <p>
            A continuous walk links eight planted beds. The central floor stays clear for a host and
            a visiting group.
          </p>
          <div className="dome-play">
            {button(
              'visit',
              seated ? 'View from a seat' : 'View from the floor',
              undefined,
              undefined,
              Eye,
            )}
          </div>
          <div className="dome-play">
            {button('plantingStudy', 'Planting & water', undefined, undefined, Leaf)}
          </div>
        </>
      ),
    )
    ui.content(
      'domeRail',
      inside ? (
        <>
          {button('entry', 'Entry', station === 'entry')}
          {button('seat', seated ? 'Seat' : 'Floor', station === 'seat')}
          {button('path', 'Garden path', station === 'path')}
        </>
      ) : (
        button('enter', 'Look inside', undefined, undefined, Eye)
      ),
    )
    ui.pressed('garden', !show && !access)
    ui.pressed('show', show)
    ui.pressed('orbit', view === 'orbit')
    ui.pressed('plan', plan && !section && !media?.equipment && (!beds || beds.drawing === 'ring'))
    ui.pressed('inside', inside)
    ui.show('shellControls', view === 'orbit')
    ui.show('lookHint', inside)
    ui.pressed('cut', open)
    ui.pressed('roof', !open)
    ui.pressed('seated', seated && selection.step === undefined)
    ui.pressed('clear', !seated && selection.step === undefined)
    drawTransfer()
    redraw()
  }
  ui.actions.choose = (id, value) => {
    if (beds) {
      if (id === 'bedChoice') {
        beds.index = Number(value)
        if (view === 'inside') fit()
      }
      if (id === 'waterCase') {
        beds.condition = value as PlantingSelection['condition']
        if (beds.drawing !== 'service') {
          beds.drawing = 'water'
          view = 'plan'
          fit()
        }
      }
    }
    if (media) {
      if (id === 'avLayout') media.layout = value as MediaSelection['layout']
      if (id === 'avPerson') media.person = value
      if (id === 'avSample') media.sample = Number(value)
      if (id === 'avScene') media.scene = value as MediaSelection['scene']
      if (view === 'inside' && id !== 'avScene') fit()
    }
    if (transfer && (id === 'chairProgress' || id === 'chairChoice')) {
      transfer.playing = false
      transfer.position = id === 'chairProgress' ? Number(value) / 100 : Number(value) + 0.48
    }
    if (id === 'domeStop') selection = { ...selection, target: value }
    if (id === 'domeCondition')
      selection = {
        ...selection,
        condition: value as AccessSelection['condition'],
        direction: value === 'normal' ? selection.direction : 'returning',
      }
    update()
  }
  ui.actions.run = (key) => {
    if (key === 'plantingStudy') {
      plantingReport ??= studyDomePlanting()
      bedFiles ??= plantingFiles(plantingReport)
      beds = startPlanting()
      gardenModel.visible = false
      rig = createDomeRig()
      rig.setScene('daylight')
      dome.root.add(rig.root)
      view = 'plan'
      fit()
    }
    if (beds && ['show', 'garden', 'access', 'reset', 'closeBeds'].includes(key)) {
      beds = undefined
      planting?.dispose()
      planting = undefined
      rig?.dispose()
      rig = undefined
      gardenModel.visible = true
      view = 'orbit'
      fit()
      if (key === 'garden') key = 'closeBeds'
    }
    if (beds && (key === 'current' || key === 'mature' || key === 'maintained')) {
      if (beds.growth !== key) {
        planting?.dispose()
        planting = undefined
        beds.growth = key
      }
      if (beds.drawing === 'service' || beds.drawing === 'water') {
        beds.drawing = 'ring'
        view = 'plan'
        fit()
      }
    }
    if (beds && ['bedCut', 'serviceCut', 'waterPlan'].includes(key)) {
      beds.drawing = key === 'bedCut' ? 'section' : key === 'serviceCut' ? 'service' : 'water'
      view = 'plan'
      fit()
    }
    if (key === 'avStudy') {
      playing = false
      film.seconds.value = 0
      const sun = light.sun.position
      evidence ??= studyDomePresentation([sun.x, -sun.z, sun.y])
      files ??= mediaExports(evidence)
      rig = createDomeRig()
      dome.root.add(rig.root)
      media = startMedia()
      if (layout === 'open') media.layout = 'standing'
      view = 'plan'
      fit()
    }
    if (media && ['show', 'closeMedia', 'access', 'garden', 'reset'].includes(key)) {
      rig?.dispose()
      rig = undefined
      media = undefined
      section = undefined
      view = 'orbit'
      fit()
      if (key === 'show' || key === 'closeMedia') {
        show = false
        key = 'show'
      }
    }
    if (media && (key === 'entrySection' || key === 'bankSection' || key === 'rigPlan')) {
      media.equipment = key === 'rigPlan'
      section = key === 'entrySection' ? 'entry' : key === 'bankSection' ? 'banks' : undefined
      view = 'plan'
      fit()
    }
    if (key === 'plus' || key === 'minus') return zoom(key === 'plus' ? 1.25 : 0.8)
    if (key === 'fit') return fit()
    if (key === 'closeTransfers' && transfer) {
      // Return to the last complete row, before any guests re-enter.
      const position = transfer.position
      selection = {
        ...selection,
        step: changeover
          .slice(0, -1)
          .reduce((step, _, i) => (domeLayout(layout, i).parked.length <= position ? i : step), 0),
      }
      view = 'plan'
    }
    if (
      [
        'access',
        'show',
        'garden',
        'reset',
        'seated',
        'clear',
        'moveChairs',
        'closeTransfers',
      ].includes(key)
    )
      stopTransfer()
    if (key === 'rehearse' && selection.step !== undefined && !transfer) {
      const reverse = selection.step >= changeover.length - 2
      const position = selection.step === 0 ? 0 : domeLayout(layout, selection.step).parked.length
      transfer = { model: createDomeTransport(), position, playing: false, reverse, last: 0 }
      dome.root.add(transfer.model.root)
      view = 'plan'
      fit()
    }
    if (transfer) {
      const t = transfer
      const start = () => (t.reverse ? seatTransfers.length : 0)
      if (key === 'parkSeats' || key === 'restoreSeats') {
        t.reverse = key === 'restoreSeats'
        t.playing = false
      }
      if (key === 'rewindSeats') {
        t.playing = false
        t.position = start()
      }
      if (key === 'runSeats') {
        if (t.position === (t.reverse ? 0 : seatTransfers.length)) t.reverse = !t.reverse
        t.last = 0
        t.playing = !t.playing
      }
      if (key === 'inspectRack') {
        t.playing = false
        view = 'orbit'
        open = true
        inspectBase = true
        orbit.maxZoom = 32
        ortho.zoom = Math.min(32, Math.min(ortho.top, ortho.right) / 0.77)
      } else if (
        inspectBase &&
        ['runSeats', 'rewindSeats', 'plan', 'orbit', 'roof'].includes(key)
      ) {
        fit()
      }
    }
    if (key === 'cut' || key === 'roof') open = key === 'cut'
    if (key === 'seated' || key === 'clear') {
      layout = key === 'seated' ? 'seated' : 'open'
      selection = { ...selection, step: undefined }
      if (view === 'inside' && station === 'seat')
        eyes.position.y = layout === 'seated' ? stations.seat[1] : 1.62
    }
    if (key === 'access') {
      selection = {
        ...selection,
        condition: show ? 'interrupted' : selection.condition,
        direction: show ? 'returning' : selection.direction,
      }
      access = true
      show = playing = false
      view = 'plan'
      fit()
    }
    if (key === 'outward' || key === 'returning') selection = { ...selection, direction: key }
    if (key === 'moveChairs') {
      selection = {
        ...selection,
        step: layout === 'open' ? changeover.length - 1 : 0,
        condition: 'normal',
      }
      view = 'plan'
      fit()
    }
    if (key === 'nextStep' || key === 'previousStep') {
      const step = (selection.step ?? 0) + (key === 'nextStep' ? 1 : -1)
      if (changeover[step]) selection = { ...selection, step }
    }
    if (key === 'finishChange') {
      layout = domeLayout(layout, selection.step).open ? 'open' : 'seated'
      selection = { ...selection, step: undefined }
    }
    if (key === 'garden' || key === 'show') {
      if (!access && show === (key === 'show')) return
      access = false
      selection = { ...selection, step: undefined }
      show = key === 'show'
      if (show && view === 'orbit') {
        station = 'entry'
        view = 'inside'
        fit()
      }
      playing = show && !reduce.matches
    }
    if (key === 'play') playing = !playing
    if (key === 'restart') {
      film.seconds.value = 0
      playing = true
    }
    if (key === 'reset') {
      layout = 'seated'
      access = false
      selection = { condition: 'normal', target: 'Garden loop', direction: 'outward' }
      show = playing = false
      open = true
      station = 'entry'
      film.seconds.value = 0
      view = 'orbit'
      fit()
    }
    if (
      key === 'visit' ||
      key === 'enter' ||
      key === 'inside' ||
      key === 'plan' ||
      key === 'orbit' ||
      Object.hasOwn(stations, key)
    ) {
      view = key === 'orbit' || key === 'plan' ? key : 'inside'
      if (media) media.equipment = false
      if (beds) beds.drawing = 'ring'
      section = undefined
      if (Object.hasOwn(stations, key)) station = key as Position
      if (key === 'visit' || (key === 'enter' && show)) station = 'seat'
      fit()
    }
    update()
  }
  let drag: number | undefined,
    x = 0,
    y = 0
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (view !== 'inside' || !e.isPrimary) return
      canvas.setPointerCapture(e.pointerId)
      drag = e.pointerId
      x = e.clientX
      y = e.clientY
    },
    { signal },
  )
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = undefined
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (view !== 'inside' || e.pointerId !== drag) return
      yaw -= (e.clientX - x) * 0.006
      pitch += (e.clientY - y) * 0.006
      x = e.clientX
      y = e.clientY
      look()
    },
    { signal },
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (view === 'inside') {
        e.preventDefault()
        zoom(e.deltaY > 0 ? 0.92 : 1.08)
      }
    },
    { signal, passive: false },
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
      if (e.key === 'Home') fit()
      else if (e.key === '+' || e.key === '=' || e.key === '-') zoom(e.key === '-' ? 0.8 : 1.25)
      else if (dx || dy) {
        if (view === 'inside') {
          yaw += dx * 0.1
          pitch += dy * 0.1
          look()
        } else if (view === 'orbit') {
          const p = new T.Spherical().setFromVector3(ortho.position.clone().sub(orbit.target))
          p.theta += dx * 0.12
          p.phi = T.MathUtils.clamp(p.phi - dy * 0.1, 0.05, orbit.maxPolarAngle)
          ortho.position.setFromSpherical(p).add(orbit.target)
          orbit.update()
        }
      } else return
      e.preventDefault()
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      previous = 0
      if (transfer) transfer.last = 0
      redraw()
    },
    { signal },
  )
  reduce.addEventListener(
    'change',
    () => {
      if (reduce.matches) {
        playing = false
        if (transfer) transfer.playing = false
        update()
      }
    },
    { signal },
  )
  fit()
  resize()
  update()
  ui.show('loading', false)
  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
    orbit.dispose()
    film.dispose()
    planting?.dispose()
    rig?.dispose()
    transfer?.model.dispose()
    furniture?.dispose()
    dome.dispose()
    light.dispose()
  }
}
