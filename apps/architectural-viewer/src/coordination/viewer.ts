import {
  Box,
  Map,
  Scan,
  Plus,
  Minus,
  Eye,
  EyeOff,
  Download,
  RotateCcw,
  Layers3,
  ArrowUpRight,
} from 'lucide'
import { button, icon, type Screen } from './ui'
import { stage } from './stage'
import { buildingStudy, buildModes } from './building'
import { campusStudy, campusModes } from './campus'
import './study.css'
export const studies: Record<string, string> = {
  coordination: 'frame',
  occupancy: 'use',
  annual: 'year',
  'building-review': 'review',
  'campus-review': 'places',
  handoff: 'handoff',
}
export function coordinationViewer(
  canvas: HTMLCanvasElement,
  viewer: HTMLElement,
  loading: HTMLElement,
  view: string,
) {
  const campus = ['campus-review', 'handoff'].includes(view)
  const modes: Record<string, string> = campus ? campusModes : buildModes
  let mode = studies[view]
  const title = campus ? 'Campus review' : 'Coordination'
  document.title = 'Eco Campus · ' + title
  document.body.classList.add('sp-body', 'co-body')
  const header = document.querySelector('header')!
  header.innerHTML = `<a class="identity" href="#home" aria-label="Eco Campus home">${header.querySelector('.mark')!.outerHTML}<h1>Eco Campus</h1><span class="revision">${campus ? 'P11' : 'B01'}</span></a>
 <div class="sp-links">${campus ? '<a href="#coordination">Building ' + icon(ArrowUpRight) + '</a><a href="#terrain">Terrain ' + icon(ArrowUpRight) + '</a>' : '<a href="#stormwater">Stormwater ' + icon(ArrowUpRight) + '</a><a href="#campus-review">Campus ' + icon(ArrowUpRight) + '</a>'}</div>`
  viewer.dataset.mode = view
  viewer.setAttribute('aria-label', title)
  viewer.innerHTML = `<section class="sp-board" aria-label="${title}">
 <div class="sp-title">${icon(Layers3)}<h2>${title}</h2>${button('reset', '', undefined, 'Reset study', RotateCcw)}</div>
 <div class="sp-tabs" role="group" aria-label="Study sections">${Object.entries(modes)
   .map(([k, v]) => button('tab:' + k, v))
   .join('')}</div>
 <div id="spPanel"></div>
 <div class="sp-footer"><span id="coRef"></span>${button('csv', ' CSV', undefined, 'Export study CSV', Download)}</div>
 </section>
 <section id="spStage" aria-label="Interactive white model"><div id="spHud"></div>
 <div class="sp-caption"><div id="spCode" class="sp-eyebrow"></div><strong id="spName"></strong></div>
 <div id="spCamera" class="sp-float">${button('orbit', '3D', true, undefined, Box)}${button('plan', 'Plan', false, undefined, Map)}<i></i>${button('layer', '', true, 'Labels and route overlay', Eye)}</div>
 <div id="spTools" class="sp-float">${button('plus', '', undefined, 'Zoom in', Plus)}${button('minus', '', undefined, 'Zoom out', Minus)}${button('fit', '', undefined, 'Fit view', Scan)}</div>
 <div id="coRail" class="sp-float"></div></section>`
  const get = (id: string) => document.getElementById(id)!
  const b = (key: string) => viewer.querySelector<HTMLButtonElement>('[data-cmd="' + key + '"]')!
  const press = (key: string, v: boolean) => b(key).setAttribute('aria-pressed', String(v))
  canvas.setAttribute('aria-label', title + ' white model. Press Home to fit the view.')
  get('spStage').prepend(canvas)
  viewer.append(loading)
  const display = stage(canvas, get('spStage'), get('spHud'))
  const listeners = new AbortController()
  let study: ReturnType<typeof campusStudy> | ReturnType<typeof buildingStudy>
  function dispose() {
    listeners.abort()
    try {
      study?.dispose()
    } finally {
      display.dispose()
    }
  }
  let visible = true,
    screen: Screen
  function refresh(reset = false) {
    const panel = get('spPanel')
    const scroll = panel.scrollTop
    const active = document.activeElement as HTMLElement
    const focus = active?.closest('#spPanel,#coRail')
      ? active.id
        ? '#' + active.id
        : active.dataset.cmd
          ? '[data-cmd="' + active.dataset.cmd + '"]'
          : ''
      : ''
    display.clear()
    screen = study.render(mode)
    get('spCode').textContent = screen.title
    get('spName').textContent = screen.subtitle
    get('coRef').textContent = screen.filename.split('-')[0] + ' · Concept study'
    panel.innerHTML = screen.panel
    get('coRail').innerHTML = screen.rail ?? ''
    get('coRail').hidden = !screen.rail
    for (const k of Object.keys(modes)) press('tab:' + k, mode === k)
    panel.scrollTop = reset ? 0 : scroll
    if (reset) viewer.querySelector('.sp-board')!.scrollTop = 0
    if (!reset && focus) viewer.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  }
  viewer.addEventListener(
    'change',
    (e) => {
      const el = e.target as HTMLSelectElement
      if (el.dataset.key) {
        study.input(el.dataset.key, el.value)
        refresh()
      }
    },
    { signal: listeners.signal },
  )
  function orient(top: boolean) {
    display.orient(top)
    press('plan', top)
    press('orbit', !top)
  }
  function labels(on: boolean) {
    visible = on
    display.show(on)
    b('layer').innerHTML = icon(on ? Eye : EyeOff)
    press('layer', on)
  }
  viewer.addEventListener(
    'click',
    (e) => {
      const action = (e.target as Element).closest<HTMLElement>('[data-cmd]')?.dataset.cmd
      if (!action) return
      if (action === 'orbit' || action === 'plan') return orient(action === 'plan')
      if (action === 'fit') return display.fit()
      if (action === 'plus' || action === 'minus')
        return display.zoom(action === 'plus' ? 1.25 : 0.8)
      if (action === 'layer') return labels(!visible)
      if (action === 'csv') {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(
          new Blob([screen.download()], { type: 'text/csv;charset=utf-8' }),
        )
        link.download = 'EC-' + screen.filename + '.csv'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 15000)
        return
      }
      if (action.startsWith('tab:')) {
        mode = action.slice(4)
        study.input('focus', '0')
        refresh(true)
        return
      }
      if (action.includes('=')) {
        const [k, v] = action.split('=')
        study.input(k, v)
      } else study.cmd(action)
      if (action === 'reset') {
        mode = studies[view]
        orient(false)
        labels(true)
      }
      refresh(action === 'reset')
      if (action === 'reset') display.fit()
    },
    { signal: listeners.signal },
  )
  try {
    study = campus ? campusStudy(display) : buildingStudy(display)
    refresh(true)
    loading.hidden = true
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
