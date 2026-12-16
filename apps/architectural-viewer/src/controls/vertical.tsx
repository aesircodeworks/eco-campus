import { type Controls, Control } from '@/components/Controls'
import { plates, polar, type Mode } from '@aesircodeworks/eco-campus/core'
import {
  stair,
  stairRadius,
  stairApproach,
  stairHeight,
  stepAngle,
  steps,
  rise,
  floors,
  liftStops,
  lastLift,
} from '@aesircodeworks/eco-campus/spatial'
import { type Elevator } from '@aesircodeworks/eco-campus/interactions'
import type { navigation } from '../navigation/navigation'

const get = (id: string) => document.getElementById(id)!
const button = (id: string) => get(id) as HTMLButtonElement
const roof = plates.length - 1
const lobbyFov = () => (innerWidth < 620 ? 98 : 91)

export function vertical(
  ui: Controls,
  nav: ReturnType<typeof navigation>,
  lift: Elevator,
  actions: {
    mode: (next: Mode) => void
    changed: () => void
    clear: () => void
    draw: () => void
    relight: () => void
  },
) {
  let tour: 'stairs' | 'elevator' | null = null
  let climb: null | { from: number; to: number; elapsed: number; paused: boolean } = null
  let lobby = 0
  const viewer = get('viewer'),
    panel = get('journey'),
    status = get('routeStatus')
  const progress = get('routeProgress').firstElementChild as HTMLElement
  const words = (el: HTMLElement, value: string) => ui.content(el.id, value)
  ui.content(
    'stops',
    liftStops.map((p, i) => (
      <Control
        key={p.id}
        id={'stop-' + p.id}
        title={floors[i].name + ' · ' + p.z + ' m'}
        aria-label={p.id + ' ' + floors[i].name}
        onClick={() => {
          if (lift.go(i)) update()
        }}
      >
        {p.id}
      </Control>
    )),
  )
  const upper = button('upStair'),
    lower = button('downStair'),
    pause = button('pauseStair'),
    walk = button('freeWalk')
  const ride = button('rideAction')
  function update() {
    const stairs = tour === 'stairs'
    const riding = tour === 'elevator'
    const atRoof = !liftStops[nav.level]
    ui.set('elevator', { hidden: atRoof })
    ui.show('roofNote', atRoof)
    ui.show('journey', !!tour)
    viewer.classList.toggle('guided', riding || !!climb)
    viewer.classList.toggle('detailing', !!tour)
    ui.set('stairs', { pressed: stairs })
    ui.set('elevator', { pressed: riding })
    ui.show('stairControls', stairs)
    ui.show('elevatorControls', riding)
    if (!climb) delete panel.dataset.half
    if (!tour) return
    const i = nav.level
    let frac = 0,
      z = nav.feet.z
    let stage = ''
    if (stairs) {
      const level = plates[i]
      words(get('routeName'), 'East stair')
      ui.set('upStair', { hidden: !!climb || i === roof })
      ui.set('downStair', { hidden: !!climb || i === 0 })
      ui.show('pauseStair', !!climb)
      ui.set('freeWalk', { hidden: nav.mode !== 'walk' })
      if (i < roof) words(upper, 'Walk up ↑ ' + plates[i + 1].id)
      if (i > 0) words(lower, 'Walk down ↓ ' + plates[i - 1].id)
      words(pause, climb?.paused ? 'Resume' : 'Pause')
      stage = climb ? (climb.paused ? 'paused' : 'climbing') : 'landing'
      if (climb) {
        const { from, to } = climb
        const onHalf = Math.abs(z - plates[Math.min(from, to)].z - rise / 2) < 0.001
        words(
          status,
          (climb.paused ? 'Paused · ' : '') +
            (onHalf ? 'Half landing' : plates[from].id + ' → ' + plates[to].id),
        )
        frac = Math.abs(z - plates[from].z) / rise
      } else {
        z = level.z
        words(
          status,
          nav.mode === 'walk'
            ? level.id + ' · ' + floors[i].name
            : i === roof
              ? 'RF · Stair access only'
              : level.id + ' · 14 + 14 risers · 5 m rise',
        )
      }
    } else {
      z = lift.z
      stage = lift.phase
      const stop = plates[lift.stop].id,
        dest = plates[lift.target].id
      words(get('routeName'), 'West elevator')
      const label = {
        travel: lift.aboard ? 'Riding to ' + dest : 'Calling car to ' + dest,
        opening: 'Opening at ' + stop,
        closing: 'Closing · ' + dest,
        shutting: 'Closing at ' + stop,
        open: stop + ' · Choose a floor',
        inside: stop + ' · ' + floors[lift.stop].name,
        boarding: 'Boarding at ' + stop,
        leaving: 'Exiting at ' + stop,
        parked: 'Parked',
      }
      words(status, label[lift.phase])
      liftStops.forEach((p, k) =>
        ui.set('stop-' + p.id, {
          disabled: lift.moving || k === lift.stop,
          pressed: lift.target === k,
          current: k === Math.round(z / rise),
        }),
      )
      ui.set(ride.id, { disabled: lift.moving })
      words(ride, lift.moving ? 'In use' : lift.aboard ? 'Walk out' : 'Enter car')
      frac = z / liftStops[lastLift].z
    }
    panel.dataset.phase = stage
    progress.style.transform = 'scaleX(' + frac + ')'
    words(get('routeReading'), '+' + z.toFixed(2) + ' m')
  }
  function close() {
    if (!tour) return
    if (tour === 'stairs') actions.relight()
    if (tour === 'elevator') {
      const i = lift.aboard ? lift.stop : lobby
      lift.reset()
      nav.choose(i)
      actions.relight()
    }
    if (nav.mode === 'walk') nav.release()
    if (climb) nav.syncWalkLevel()
    tour = null
    actions.changed()
    climb = null
    update()
    actions.draw()
  }
  function detail(smooth = true) {
    close()
    if (nav.mode !== 'orbit') actions.mode('orbit')
    actions.clear()
    tour = 'stairs'
    actions.changed()
    actions.relight()
    nav.stairDetail(smooth)
    update()
  }
  function call() {
    if (!liftStops[nav.level]) return
    close()
    if (nav.mode !== 'walk') actions.mode('walk')
    actions.clear()
    tour = 'elevator'
    actions.changed()
    lobby = nav.level
    nav.clear()
    lift.call(lobby)
    nav.guide(lift.view(lobby), lobby, lobbyFov())
    update()
  }
  const a0 = stair.start - stairApproach,
    a1 = stair.end + stairApproach
  const seconds = 8
  function sample() {
    if (!climb) return
    const { from, to, elapsed } = climb
    const up = to > from
    const t = elapsed / seconds
    const f = up ? t : 1 - t
    const a = a0 + (a1 - a0) * f
    const [x, y] = polar(0, 0, stairRadius, a)
    const z = plates[Math.min(from, to)].z + stairHeight(a)
    const atHalf = a >= stepAngle(steps / 2 - 1) && a < stepAngle(steps / 2)
    const yaw = (up ? 0 : Math.PI) - a + (up ? -0.095 : 0.095)
    const pitch = up ? 0.024 : -0.65
    // Ease out onto the gallery. Manual walking can resume from any tread.
    const exit = Math.max(0, (t - 0.84) / 0.16)
    nav.guide(
      { x, y, z, yaw, pitch: pitch + (-0.23 - pitch) * exit },
      t === 1 ? to : from,
      73,
      t > 0,
    )
    if (atHalf) panel.dataset.half = 'true'
    else delete panel.dataset.half
    if (t === 1) {
      nav.release()
      climb = null
    }
  }
  function takeStair(direction: number) {
    const from = nav.level,
      to = from + direction
    if (climb || !plates[to]) return
    if (nav.mode !== 'walk') actions.mode('walk')
    actions.clear()
    tour = 'stairs'
    actions.changed()
    nav.clear()
    climb = { from, to, elapsed: 0, paused: false }
    sample()
    update()
  }
  function tick(dt: number) {
    if (climb && !climb.paused) {
      climb.elapsed = Math.min(seconds, climb.elapsed + dt)
      sample()
      update()
    }
    if (tour === 'elevator' && lift.tick(dt)) {
      if (lift.aboard) lobby = lift.stop
      nav.guide(lift.view(lobby), lobby, lobbyFov())
      if (lift.phase === 'parked') close()
      else {
        if (!lift.moving) actions.relight()
        update()
      }
    }
  }
  ui.click(upper.id, () => takeStair(1))
  ui.click(lower.id, () => takeStair(-1))
  ui.click(pause.id, () => {
    if (climb) {
      climb.paused = !climb.paused
      update()
    }
  })
  ui.click(walk.id, close)
  ui.click('stairs', () => detail())
  ui.click('elevator', call)
  ui.click('liftCall', call)
  ui.click(ride.id, () => {
    if (lift.aboard) lift.leave()
    else lift.board()
    update()
  })
  ui.click('closeRoute', () => {
    const reset = tour === 'stairs' && nav.mode === 'orbit'
    close()
    if (reset) nav.home()
  })
  return {
    tick,
    close,
    detail,
    takeStair,
    update,
    get active() {
      return tour
    },
    get locked() {
      return !!climb || tour === 'elevator'
    },
  }
}
