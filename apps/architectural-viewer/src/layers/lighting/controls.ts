import {
  createElement,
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
  X,
  Lightbulb,
} from 'lucide'
import {
  solar,
  dayBounds,
  clock,
  circuits,
  solarClock,
  type Circuit,
  type Lighting,
  type Control,
  type Season,
} from '@aesircodeworks/eco-campus/systems/lighting'
import '../../styles/lighting.css'

const el = (id: string) => document.getElementById(id)!
const b = (id: string) => el(id) as HTMLButtonElement
const select = (id: string) => el(id) as HTMLSelectElement
const press = (id: string, on: boolean) => el(id).setAttribute('aria-pressed', String(on))
const check = (id: string, on: boolean) => el(id).setAttribute('aria-checked', String(on))
const labels = ['Studio', 'Day', 'Dusk', 'Night']
const presets = ['studio', 'day', 'dusk', 'night']
const controls: Control[] = ['auto', 'on', 'off']
const setIcon = (id: string, icon: typeof Sun) => el(id).replaceChildren(createElement(icon))
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
const row = (id: string, label: string) =>
  '<button id="' + id + '" role="switch"><span>' + label + '</span><i class="switch"></i></button>'

export function lightingUI(
  s: Lighting,
  actions: {
    draw: () => void
    frame: () => void
    compact: () => boolean
    prepare: () => void
    visit: (view: string) => void
  },
) {
  const panel = el('lightPanel')
  const timer = solarClock(s)
  const groups = Object.keys(circuits) as Circuit[]
  let open = false
  panel.innerHTML = `
    <div class="lightHeader">
      <button id="lightFold" aria-expanded="true" aria-controls="lightBody"><span id="skyIcon"></span>Lighting <span id="smallClock"></span><span id="lightChevron"></span></button>
      <button id="lightClose" aria-label="Close lighting" title="Keep this lighting and return to view controls"></button>
    </div>
    <div id="lightBody">
      <select id="lightView" aria-label="Lighting viewpoint">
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
      </select>
      <div class="skinViews" role="group" aria-label="Lighting presets">${presets.map((key, i) => '<button id="light-' + key + '">' + labels[i] + '</button>').join('')}</div>
      <div id="skyCard">
        <div id="solarReadout"><strong id="sunTime"></strong><div id="sunMetrics"></div><button id="playSun"></button></div>
        <label id="sunScrub">
          <svg viewBox="0 0 240 54" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="skyTint" x2="0" y2="1"><stop stop-color="#edac42" stop-opacity=".46"/><stop offset="1" stop-color="#edac42" stop-opacity=".035"/></linearGradient>
            </defs>
            <path id="areaUnder" fill="url(#skyTint)"/>
            <path id="solarCurve" fill="none" stroke="#bd8029" stroke-width="1.4"/>
            <path d="M9,43H231" stroke="#9ca99e" stroke-width="1"/>
            <path id="sunLine" stroke="#b37825" stroke-dasharray="2 2"/>
            <circle id="sunBall" r="5" fill="#e79d25" stroke="#fff" stroke-width="2"/>
          </svg>
          <input type="range" min="240" max="1260" step="1" id="solarTime" aria-label="Solar time in minutes" />
        </label>
        <div id="timeAxis"><span>04</span><span>08</span><span>12</span><span>16</span><span>20</span></div>
      </div>
      <div id="sunInfo"><select id="season" aria-label="Illustrative sun path"><option value="equinox">Equinox</option><option value="june">June solstice</option><option value="december">Dec solstice</option></select><span id="dayBounds"></span></div>
      <div id="sunSwitches">
        ${row('showShadow', 'Shadows')}
        ${row('showPath', 'Sun path')}
        ${row('showExposure', 'Solar exposure')}
      </div>
      <div id="sunLegend" hidden><span>Direct sun</span><span>Shade</span></div>
      <div id="lightControl">
        <button id="circuitToggle" aria-expanded="false" aria-controls="circuits"><span></span>Artificial lights <small id="lampState"></small><i></i></button>
        <div class="skinViews" role="group" aria-label="Artificial lighting">${controls.map((key, i) => '<button id="lamp-' + key + '">' + ['Auto', 'On', 'Off'][i] + '</button>').join('')}</div>
        <div id="circuits" hidden>${groups.map((key) => row('circuit-' + key, circuits[key])).join('')}</div>
      </div>
      <p id="lightNote">Illustrative · 23.5° S · Project north<br/>Local solar time</p>
    </div>`
  for (const [id, icon] of [
    ['showShadow', Eclipse],
    ['showPath', Orbit],
    ['showExposure', SunMedium],
  ] as const)
    b(id).prepend(createElement(icon))
  for (const key of groups) b('circuit-' + key).prepend(createElement(Lightbulb))
  setIcon('lightClose', X)
  setIcon('lightChevron', ChevronUp)
  b('circuitToggle').querySelector('span')!.append(createElement(LampDesk))
  b('circuitToggle').querySelector('i')!.append(createElement(ChevronUp))
  const input = el('solarTime') as HTMLInputElement
  function fold(expand: boolean) {
    el('lightBody').hidden = !expand
    b('lightFold').setAttribute('aria-expanded', String(expand))
    actions.frame()
  }
  function show(next: boolean) {
    if (next === open) return
    if (next) actions.prepare()
    open = next
    panel.hidden = !open
    el('viewer').classList.toggle('lighting', open)
    b('lighting').setAttribute('aria-expanded', String(open))
    press('lighting', open)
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
      b('playSun').title = playback
      b('playSun').setAttribute('aria-label', playback)
      lastPlayback = playback
    }
    if (drawnSeason !== s.season) {
      drawnSeason = s.season
      select('season').value = s.season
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
    el('sunBall').setAttribute('fill', night ? '#344664' : '#e79d25')
    input.value = String(Math.round(s.hour * 60))
    input.setAttribute('aria-valuetext', time + ' solar time')
    panel.classList.toggle('studio', s.studio)
    panel.classList.toggle('afterDark', night && !s.studio)
    el('viewer').classList.toggle('darkSky', !s.studio && !s.exposure && altitude < 2)
    b('lighting').classList.toggle('timeActive', !s.studio)
    b('lighting').title = 'Lighting (L) · ' + (s.studio ? 'Studio' : time)
    check('showShadow', s.shadows || s.exposure)
    check('showPath', s.path)
    check('showExposure', s.exposure)
    b('showShadow').disabled = s.exposure
    el('sunLegend').hidden = !s.exposure
    el('lightControl').hidden = s.exposure
    for (const key of controls) press('lamp-' + key, key === s.control && !s.studio)
    for (const key of groups) check('circuit-' + key, s.enabled[key])
    const strength = s.studio || s.control === 'off' ? 0 : s.control === 'on' ? 1 : automatic
    text('lampState', Math.round(strength * 100) + '%')
    actions.draw()
  }
  const ease = () => !matchMedia('(prefers-reduced-motion: reduce)').matches
  b('lighting').onclick = () => show(!open)
  b('lightClose').onclick = () => show(false)
  b('lightFold').onclick = () => fold(!!el('lightBody').hidden)
  b('playSun').onclick = () => {
    timer.play()
    refresh()
  }
  input.oninput = () => {
    timer.seek(+input.value / 60)
    refresh()
  }
  select('season').onchange = () => {
    s.studio = false
    s.season = select('season').value as Season
    select('season').blur()
    refresh()
  }
  select('lightView').onchange = () => {
    const view = select('lightView').value
    if (!view) return
    select('lightView').blur()
    actions.visit(view)
    select('lightView').value = ''
    if (actions.compact()) fold(false)
    actions.frame()
    refresh()
  }
  presets.forEach(
    (p, i) =>
      (b('light-' + p).onclick = () => {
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
  b('showShadow').onclick = () => {
    s.shadows = !s.shadows
    refresh()
  }
  b('showPath').onclick = () => {
    s.studio = false
    s.path = !s.path
    refresh()
  }
  b('showExposure').onclick = () => {
    s.exposure = !s.exposure
    s.studio = false
    if (s.exposure && solar(s.hour, s.season).altitude <= 0) timer.seek(8.5)
    refresh()
  }
  for (const key of controls)
    b('lamp-' + key).onclick = () => {
      s.studio = false
      s.control = key
      refresh()
    }
  b('circuitToggle').onclick = () => {
    const expand = el('circuits').hidden
    b('circuitToggle').setAttribute('aria-expanded', String(expand))
    el('circuits').hidden = !expand
    if (expand) el('circuits').scrollIntoView({ block: 'nearest' })
  }
  for (const key of groups)
    b('circuit-' + key).onclick = () => {
      s.studio = false
      s.enabled[key] = !s.enabled[key]
      if (s.control === 'off' || (s.control === 'auto' && solar(s.hour, s.season).automatic === 0))
        s.control = 'on'
      refresh()
    }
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
