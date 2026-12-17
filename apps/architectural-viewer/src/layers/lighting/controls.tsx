import { StudyHeader } from '@/components/Study'
import { Fragment } from 'react'
import { Panel, Control, type Controls, Input, NativeSelect, Readout } from '@/components/Controls'
import {
  type LucideIcon,
  Sun,
  Moon,
  Sunset,
  Play,
  Pause,
  LampDesk,
  SunMedium,
  Orbit,
  Eclipse,
  ChevronUp,
  Lightbulb,
} from 'lucide-react'
import {
  solar,
  dayBounds,
  clock,
  circuits,
  solarClock,
  type Circuit,
  type Lighting,
  type Control as LightControl,
  type Season,
} from '@aesircodeworks/eco-campus/systems/lighting'

const el = (id: string) => document.getElementById(id)!
const select = (id: string) => el(id) as HTMLSelectElement
const labels = ['Studio', 'Day', 'Dusk', 'Night']
const presets = ['studio', 'day', 'dusk', 'night']
const controls: LightControl[] = ['auto', 'on', 'off']
const groups = Object.keys(circuits) as Circuit[]
const row = (id: string, label: string) => (
  <Control id={id} role="switch">
    {id === 'showShadow' ? (
      <Eclipse />
    ) : id === 'showPath' ? (
      <Orbit />
    ) : id === 'showExposure' ? (
      <SunMedium />
    ) : (
      <Lightbulb />
    )}
    <span>{label}</span>
    <i className="switch"></i>
  </Control>
)

export function LightingPanel() {
  return (
    <>
      <StudyHeader
        prefix="light"
        className="lightHeader"
        title="lighting"
        closeHint="Keep this lighting and return to view controls"
      >
        <span id="skyIcon">
          <Readout name="skyIcon" />
        </span>
        Lighting{' '}
        <span id="smallClock">
          <Readout name="smallClock" />
        </span>
        <span id="lightChevron">
          <ChevronUp />
        </span>
      </StudyHeader>
      <Panel id="lightBody">
        <NativeSelect id="lightView" aria-label="Lighting viewpoint">
          <option value="">Choose a viewpoint</option>
          <option value="exterior">Building exterior</option>
          <option value="garden">Roof garden</option>
          <option value="east">Coworking terrace · L01</option>
          <option value="review">Review terraces · L02</option>
          <option value="interior">Lobby & café · Plan</option>
          <option value="atrium">Atrium · Walk</option>
          <option value="gallery">Gallery · Walk</option>
          <option value="stairs">East stair</option>
          <option value="entry">South entrance · Walk</option>
        </NativeSelect>
        <div className="skinViews" role="group" aria-label="Lighting presets">
          {presets.map((key, i) => (
            <Control key={i} id={`light-${key}`}>
              {labels[i]}
            </Control>
          ))}
        </div>
        <div id="skyCard">
          <div id="solarReadout">
            <strong id="sunTime">
              <Readout name="sunTime" />
            </strong>
            <div id="sunMetrics">
              <Readout name="sunMetrics" />
            </div>
            <Control id="playSun" />
          </div>
          <label id="sunScrub">
            <svg viewBox="0 0 240 54" preserveAspectRatio="none" aria-hidden="true">
              <path id="areaUnder" fill="var(--amber)" fillOpacity=".12" />
              <path id="solarCurve" fill="none" stroke="var(--amber)" strokeWidth="1.4" />
              <path d="M9,43H231" stroke="rgb(from var(--ink) r g b / 45%)" strokeWidth="1" />
              <path id="sunLine" stroke="var(--amber)" strokeDasharray="2 2" />
              <circle
                id="sunBall"
                r="5"
                fill="var(--amber)"
                stroke="var(--paper)"
                strokeWidth="2"
              />
            </svg>
            <Input
              type="range"
              min="240"
              max="1260"
              step="1"
              id="solarTime"
              aria-label="Solar time in minutes"
            />
          </label>
          <div id="timeAxis">
            <span>04</span>
            <span>08</span>
            <span>12</span>
            <span>16</span>
            <span>20</span>
          </div>
        </div>
        <div id="sunInfo">
          <NativeSelect id="season" aria-label="Illustrative sun path">
            <option value="equinox">Equinox</option>
            <option value="june">June solstice</option>
            <option value="december">Dec solstice</option>
          </NativeSelect>
          <span id="dayBounds">
            <Readout name="dayBounds" />
          </span>
        </div>
        <div id="sunSwitches">
          {row('showShadow', 'Shadows')}
          {row('showPath', 'Sun path')}
          {row('showExposure', 'Solar exposure')}
        </div>
        <Panel id="sunLegend" hidden>
          <span>Direct sun</span>
          <span>Shade</span>
        </Panel>
        <Panel id="lightControl">
          <Control id="circuitToggle" aria-expanded="false" aria-controls="circuits">
            <span>
              <LampDesk />
            </span>
            Artificial lights{' '}
            <small id="lampState">
              <Readout name="lampState" />
            </small>
            <i>
              <ChevronUp />
            </i>
          </Control>
          <div className="skinViews" role="group" aria-label="Artificial lighting">
            {controls.map((key, i) => (
              <Control key={i} id={`lamp-${key}`}>
                {['Auto', 'On', 'Off'][i]}
              </Control>
            ))}
          </div>
          <Panel id="circuits" hidden>
            {groups.map((key) => (
              <Fragment key={key}>{row('circuit-' + key, circuits[key])}</Fragment>
            ))}
          </Panel>
        </Panel>
        <p id="lightNote">
          Illustrative · 23.5° S · Project north
          <br />
          Local solar time
        </p>
      </Panel>
    </>
  )
}
export function lightingUI(
  ui: Controls,
  s: Lighting,
  actions: {
    draw: () => void
    frame: () => void
    compact: () => boolean
    changed: () => void
    prepare: () => void
    visit: (view: string) => void
  },
) {
  const text = ui.content,
    press = ui.pressed,
    check = (id: string, checked: boolean) => ui.set(id, { checked }),
    setIcon = (id: string, Icon: LucideIcon) => ui.content(id, <Icon />)

  const panel = el('lightPanel')
  const timer = solarClock(s)

  let open = false

  function fold(expand: boolean) {
    ui.show('lightBody', expand)
    ui.set('lightFold', { expanded: expand })
    actions.frame()
  }
  function show(next: boolean) {
    if (next === open) return
    if (next) actions.prepare()
    open = next
    actions.changed()
    ui.show('lightPanel', open)
    el('viewer').classList.toggle('lighting', open)
    if (!open) timer.stop()
    else {
      el('sidebar').scrollTop = 0
      fold(!actions.compact())
    }
    refresh()
    actions.frame()
  }
  const x = (hour: number) => 9 + (222 * (hour - 4)) / 17
  const y = (a: number) => 43 - (36 * Math.max(0, a)) / 90
  let drawnSeason = '',
    lastIcon = '',
    lastPlayback = ''
  function refresh() {
    const { sunrise, sunset } = dayBounds(s.season)
    const { altitude, azimuth, automatic } = solar(s.hour, s.season)
    const night = altitude <= 0
    const name = s.studio ? 'Studio' : night ? 'Night' : altitude < 10 ? 'Twilight' : 'Day'
    const time = clock(s.hour)
    const targets = [-1, 8.5, sunset - 0.15, 20]
    for (const [i, p] of presets.entries())
      press('light-' + p, i === 0 ? s.studio : !s.studio && Math.abs(s.hour - targets[i]) < 0.009)
    text('smallClock', s.studio ? 'Studio' : time)
    text('sunTime', s.studio ? 'Studio' : time)
    text(
      'sunMetrics',
      s.studio
        ? 'Fixed light'
        : night
          ? 'Below horizon'
          : Math.round(altitude) + '° high · ' + (Math.round(azimuth) % 360) + '° az',
    )
    if (lastIcon !== name) {
      setIcon('skyIcon', night && !s.studio ? Moon : name === 'Twilight' ? Sunset : Sun)
      lastIcon = name
    }
    const playback = timer.playing ? 'Pause daylight' : 'Play daylight'
    if (lastPlayback !== playback) {
      setIcon('playSun', timer.playing ? Pause : Play)
      ui.set('playSun', { title: playback })
      ui.set('playSun', { label: playback })
      lastPlayback = playback
    }
    if (drawnSeason !== s.season) {
      drawnSeason = s.season
      ui.set('season', { value: s.season })
      const path = Array.from({ length: 97 }, (_, i) => {
        const hour = sunrise + ((sunset - sunrise) * i) / 96
        return (
          (i ? 'L' : 'M') + x(hour).toFixed(2) + ' ' + y(solar(hour, s.season).altitude).toFixed(2)
        )
      }).join(' ')
      el('solarCurve').setAttribute('d', path)
      el('areaUnder').setAttribute('d', path + 'Z')
      text('dayBounds', '↑ ' + clock(sunrise) + '   ↓ ' + clock(sunset))
    }
    const cx = x(s.hour),
      cy = y(altitude)
    el('sunLine').setAttribute('d', 'M' + cx + ' ' + cy + 'V43')
    el('sunBall').setAttribute('cx', String(cx))
    el('sunBall').setAttribute('cy', String(cy))
    el('sunBall').setAttribute('fill', night ? 'var(--ink)' : 'var(--amber)')
    ui.set('solarTime', { value: Math.round(s.hour * 60), valueText: time + ' solar time' })
    panel.classList.toggle('studio', s.studio)
    panel.classList.toggle('afterDark', night && !s.studio)
    el('viewer').classList.toggle('darkSky', !s.studio && !s.exposure && altitude < 2)
    check('showShadow', s.shadows || s.exposure)
    check('showPath', s.path)
    check('showExposure', s.exposure)
    ui.set('showShadow', { disabled: s.exposure })
    ui.show('sunLegend', s.exposure)
    ui.set('lightControl', { hidden: s.exposure })
    for (const key of controls) press('lamp-' + key, key === s.control && !s.studio)
    for (const key of groups) check('circuit-' + key, s.enabled[key])
    const strength = s.studio || s.control === 'off' ? 0 : s.control === 'on' ? 1 : automatic
    text('lampState', Math.round(strength * 100) + '%')
    actions.draw()
  }
  const ease = () => !matchMedia('(prefers-reduced-motion: reduce)').matches
  ui.click('lightClose', () => show(false))
  ui.click('lightFold', () => fold(!!ui.get('lightBody').hidden))
  ui.click('playSun', () => {
    timer.play()
    refresh()
  })
  ui.input('solarTime', (value) => {
    timer.seek(+value / 60)
    refresh()
  })
  ui.change('season', (value) => {
    s.studio = false
    s.season = value as Season
    select('season').blur()
    refresh()
  })
  ui.change('lightView', (view) => {
    if (!view) return
    select('lightView').blur()
    actions.visit(view)
    ui.set('lightView', { value: '' })
    if (actions.compact()) fold(false)
    actions.frame()
    refresh()
  })
  presets.forEach((p, i) =>
    ui.click('light-' + p, () => {
      if (!i) {
        timer.stop()
        s.studio = true
        s.shadows = true
        s.path = s.exposure = false
      } else {
        timer.seek([0, 8.5, dayBounds(s.season).sunset - 0.15, 20][i], ease())
        if (i === 3) s.exposure = false
      }
      refresh()
    }),
  )
  ui.click('showShadow', () => {
    s.shadows = !s.shadows
    refresh()
  })
  ui.click('showPath', () => {
    s.studio = false
    s.path = !s.path
    refresh()
  })
  ui.click('showExposure', () => {
    s.exposure = !s.exposure
    s.studio = false
    if (s.exposure && solar(s.hour, s.season).altitude <= 0) timer.seek(8.5)
    refresh()
  })
  for (const key of controls)
    ui.click('lamp-' + key, () => {
      s.studio = false
      s.control = key
      refresh()
    })
  ui.click('circuitToggle', () => {
    const expand = ui.get('circuits').hidden ?? true
    ui.set('circuitToggle', { expanded: expand })
    ui.show('circuits', expand)
    if (expand) requestAnimationFrame(() => el('circuits')?.scrollIntoView({ block: 'nearest' }))
  })
  for (const key of groups)
    ui.click('circuit-' + key, () => {
      s.studio = false
      s.enabled[key] = !s.enabled[key]
      if (s.control === 'off' || (s.control === 'auto' && solar(s.hour, s.season).automatic === 0))
        s.control = 'on'
      refresh()
    })
  refresh()
  return {
    show,
    fold,
    get open() {
      return open
    },
    tick(seconds: number) {
      if (timer.tick(seconds)) refresh()
    },
  }
}
