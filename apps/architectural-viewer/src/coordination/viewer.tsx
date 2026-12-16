import { studies, reviewPage } from '../routes'
import { StudyBoard, StudyStage, StudyButton } from '@/components/Study'
import { type ReactNode, Fragment } from 'react'
import { Panel, type Controls, Readout } from '@/components/Controls'
import { Box, Map, Eye, EyeOff, Download, RotateCcw, Layers3 } from 'lucide-react'
import { button, icon, type Screen } from './ui'
import { stage } from './stage'
import { buildingStudy, buildModes } from './building'
import { campusStudy, campusModes } from './campus'
export function CoordinationStudy({ children, view }: { children: ReactNode; view: string }) {
  const campus = reviewPage(view) === 'campus-review'
  const modes: Record<string, string> = campus ? campusModes : buildModes
  const title = campus ? 'Campus review' : 'Coordination'
  return (
    <>
      <StudyBoard
        title={title}
        icon={Layers3}
        action={button('reset', '', undefined, 'Reset study', RotateCcw)}
        tabs={Object.entries(modes).map(([k, v]) => (
          <Fragment key={k}>{button('tab:' + k, v)}</Fragment>
        ))}
        footer={
          <>
            <span id="coRef">
              <Readout name="coRef" />
            </span>
            {button('csv', ' CSV', undefined, 'Export study CSV', Download)}
          </>
        }
      />
      <StudyStage
        canvas={children}
        review
        camera={
          <>
            {button('orbit', '3D', true, undefined, Box)}
            {button('plan', 'Plan', false, undefined, Map)}
            <i></i>
            <StudyButton
              id="layer"
              review
              command="layer"
              aria-label="Labels and route overlay"
              title="Labels and route overlay"
              aria-pressed
            >
              <Eye />
            </StudyButton>
          </>
        }
      >
        <Panel id="coRail" className="sp-float">
          <Readout name="coRail" />
        </Panel>
      </StudyStage>
    </>
  )
}
export function coordinationViewer(
  ui: Controls,
  canvas: HTMLCanvasElement,
  viewer: HTMLElement,
  view: string,
) {
  const campus = reviewPage(view) === 'campus-review'
  const modes: Record<string, string> = campus ? campusModes : buildModes
  let mode = studies[view]

  const get = (id: string) => document.getElementById(id)!
  const press = ui.pressed

  const display = stage(ui, canvas, get('spStage'), get('spHud'))

  let study: ReturnType<typeof campusStudy> | ReturnType<typeof buildingStudy>
  function dispose() {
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
        ? '#' + CSS.escape(active.id)
        : active.dataset.cmd
          ? '[data-cmd="' + active.dataset.cmd + '"]'
          : ''
      : ''
    display.clear()
    screen = study.render(mode)
    ui.content('spCode', screen.title)
    ui.content('spName', screen.subtitle)
    ui.content('coRef', screen.filename.split('-')[0] + ' · Concept study')
    ui.content('spPanel', screen.panel)
    ui.content('coRail', screen.rail ?? '')
    ui.show('coRail', !!screen.rail)
    for (const k of Object.keys(modes)) press('tab:' + k, mode === k)
    panel.scrollTop = reset ? 0 : scroll
    if (reset) viewer.querySelector('.sp-board')!.scrollTop = 0
    if (!reset && focus) viewer.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  }
  ui.actions.choose = (key, value) => {
    study.input(key, value)
    refresh()
  }
  function orient(top: boolean) {
    display.orient(top)
    press('plan', top)
    press('orbit', !top)
  }
  function labels(on: boolean) {
    visible = on
    display.show(on)
    ui.content('layer', icon(on ? Eye : EyeOff))
    press('layer', on)
  }
  ui.actions.run = (action) => {
    if (action === 'orbit' || action === 'plan') return orient(action === 'plan')
    if (action === 'fit') return display.fit()
    if (action === 'plus' || action === 'minus') return display.zoom(action === 'plus' ? 1.25 : 0.8)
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
  }
  try {
    study = campus ? campusStudy(display) : buildingStudy(display)
    refresh(true)
    ui.show('loading', false)
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
