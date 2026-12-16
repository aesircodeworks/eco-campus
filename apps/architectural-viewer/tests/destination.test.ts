import { MemoryRouter } from 'react-router'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createControls, ControlsContext } from '../src/components/Controls'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCampus } from '@aesircodeworks/eco-campus'
import { campusStudy } from '../src/coordination/campus'
import type { Stage } from '../src/coordination/stage'

const render = (children: ReactNode) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(ControlsContext.Provider, { value: createControls() }, children),
    ),
  )

test('handoff shows the restored gate position and follows actual route availability', (t) => {
  const model = createCampus(
    { people: false },
    { safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] },
  )
  const stage = {
    model,
    showExternal() {},
    label() {},
    line() {},
    ball() {},
    present() {},
  } as unknown as Stage
  const study = campusStudy(stage)
  t.after(() => {
    study.dispose()
    model.dispose()
  })
  model.interact('E01', 'open')
  model.update(0.2)
  assert.equal(model.doors.get('E01')?.state, 'Opening')
  study.cmd('save')
  study.input('gate', 'open')
  study.cmd('restore')
  const restored = render(study.render('handoff').panel)
  assert.equal(model.doors.get('E01')?.state, 'Opening')
  assert.match(restored, /Blocked/)
  assert.match(restored, /E01 · Opening/)
  assert.match(restored, /<button(?=[^>]*data-cmd="gate=open")(?=[^>]*aria-pressed="false")/)
  study.input('gate', 'open')
  const done = render(study.render('handoff').panel)
  assert.match(done, /<button(?=[^>]*data-cmd="gate=open")(?=[^>]*aria-pressed="true")/)
  assert.match(done, /189\.34 m/)
})
