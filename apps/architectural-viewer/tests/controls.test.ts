import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  Control,
  ControlsContext,
  createControls,
  Input,
  NativeSelect,
  Panel,
  Readout,
} from '../src/components/Controls'

test('readings only notify subscribers of the changed control in the current scene', () => {
  const controls = createControls()
  const other = createControls()
  const changes: number[] = []
  const stop = controls.subscribe('time', () => changes.push(Number(controls.get('time').value)))
  controls.set('time', { value: 10 })
  const snapshot = controls.get('time')
  controls.set('time', { value: 10 })
  assert.equal(snapshot, controls.get('time'))
  controls.content('status', 'Running')
  other.set('time', { value: 90 })
  controls.set('time', { value: 11 })
  stop()
  controls.set('time', { value: 12 })
  assert.deepEqual(changes, [10, 11])
  assert.equal(other.get('status').content, undefined)
})

test('shared React controls render accessible engine state and escape model labels', () => {
  const controls = createControls()
  controls.set('layers', { expanded: true, pressed: false, label: 'Show layers' })
  controls.show('panel', true)
  controls.content('status', 'A < B')
  controls.set('time', { value: 12, valueText: 'Noon', max: 23 })
  controls.set('lights', { checked: true })
  controls.set('scenario', { value: 'wet' })
  const page = renderToStaticMarkup(
    createElement(
      ControlsContext.Provider,
      { value: controls },
      createElement(Control, { id: 'layers' }, 'Layers'),
      createElement(
        Panel,
        { id: 'panel', hidden: true },
        createElement(Readout, { name: 'status' }),
        createElement(Input, { id: 'time', type: 'range' }),
        createElement(Input, { id: 'lights', type: 'checkbox' }),
        createElement(
          NativeSelect,
          { id: 'scenario' },
          createElement('option', { value: 'wet' }, 'Wet'),
        ),
      ),
    ),
  )
  assert.match(page, /data-slot="button"/)
  assert.match(page, /aria-expanded="true"/)
  assert.match(page, /aria-pressed="false"/)
  assert.match(page, /aria-label="Show layers"/)
  assert.doesNotMatch(page, / hidden=/)
  assert.match(page, /A &lt; B/)
  assert.match(page, /aria-valuetext="Noon"/)
  assert.match(page, /max="23"/)
  assert.match(page, /value="12"/)
  assert.match(page, /checked=""/)
  assert.match(page, /selected=""/)
})
