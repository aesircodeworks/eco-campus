// Rebuild planned records from the frozen register. Never publish this collection as renderer evidence.
import assert from 'node:assert/strict'
import { scan } from '../../../packages/eco-campus/tests/view-review/model.ts'
import { views, studies } from '../../../apps/architectural-viewer/src/routes.ts'
import {
  spatialIdentities as ids,
  resolveSpatialIdentity as byKey,
  levelsForFacility,
  spaceIdentities,
} from '../../../packages/eco-campus/src/core/identities.ts'
import {
  defaultStart,
  isometricInclinationDeg,
} from '../../../packages/eco-campus/src/view/index.ts'
import { interiorContext } from '../../../packages/eco-campus/src/navigation/register.ts'
import { domePlan } from '../../../packages/eco-campus/src/architecture/buildings/B07/index.ts'
import { site } from '../../../packages/eco-campus/src/core/site.ts'

import { angles, application, cap, page, ruleSet, validator } from './contracts.mjs'

export function inventory() {
  const revision = 'e3d764efa8813d8e7f6780ff729c96e5ee796ddb'
  const audit = scan()
  assert.equal(audit.summary.measured, 388)
  assert.equal(audit.summary.approvedDistanceToleranceM, 1e-6)
  assert.equal(audit.summary.tolerancesM[1], 1e-6)
  assert.equal(audit.summary.standardCuts[1], 263)
  assert.equal(audit.summary.standardSections[1], 383)
  assert.equal(audit.rows.filter((row) => row.silhouette.every(Boolean)).length, 372)
  const existingPaths = [
    '/',
    '/expansion',
    '/terrain',
    '/dome',
    '/safety',
    '/electrical',
    '/stormwater',
    ...[...Object.keys(views), ...Object.keys(studies)].map((key) => '/' + key),
  ]
  assert.equal(new Set(existingPaths).size, 29)

  const entities = Object.values(ids)
  const tree = byKey('ECO-FAC-000001').identifier,
    dome = byKey('ECO-FAC-000007').identifier,
    forum = byKey('ECO-FAC-000006').identifier
  const evidence = new Map(audit.rows.map((e) => [e.identifier, e]))
  const geometry = ({ entityIdentifier: id }) => {
    const m = evidence.get(id)
    return {
      nonempty: m.status === 'measured' && m.components > 0,
      footprint: m.footprint,
      crosses: (p, t) =>
        p.offset === m.cutZ && p.normal[2] === 1 && t === audit.summary.tolerancesM[1]
          ? m.cut[1]
          : undefined,
      separableLevels: audit.summary.multilevel.find(
        ([c, status]) => c === m.code && status === 'verified',
      )
        ? levelsForFacility(id).map((l) => l.identifier)
        : undefined,
    }
  }

  // These numbers are the authoring literals. Never infer a Preset from a stored angle.
  const presetAngles = {
    isometricInclinationDeg: 35.264389682754654,
    domeEntranceUpAzimuthDeg: 53.13010235415598,
  }
  assert.equal(presetAngles.isometricInclinationDeg, isometricInclinationDeg)
  for (const [index, corner] of ['NE', 'SE', 'SW', 'NW'].entries()) {
    assert(
      validator.validatePreset({
        name: 'Isometric ' + corner,
        parameters: {
          kind: 'axonometric',
          observerAzimuthDeg: 45 + 90 * index,
          observerInclinationDeg: presetAngles.isometricInclinationDeg,
        },
      }),
    )
  }
  const spanning = Object.values(spaceIdentities).filter((space) => space.spans.length > 1)
  const isolate = new Set(spanning.flatMap((space) => space.spans))
  assert.deepEqual(isolate, new Set(levelsForFacility(tree).map((l) => l.identifier)))
  assert.equal(spanning.length, 5)
  assert(levelsForFacility(forum).every((l) => !isolate.has(l.identifier)))
  const pages = [],
    defaults = [],
    rules = [],
    titles = [],
    perEntity = new Map(),
    rankCounts = {}
  function add(
    id,
    title,
    representation,
    options = { framing: { mode: 'fit' } },
    variableParameters = [],
  ) {
    const view = { entityIdentifier: id, representation, ...options, visualStyle: 'whiteModel' }
    const r = { application, view, variableParameters }
    assert(cap(r), JSON.stringify(cap.errors))
    const result = validator.validate(view, { geometry })
    assert.deepEqual(
      [result.stage, result.status, result.reason],
      ['runtime', 'unverified', 'Application Capability'],
      JSON.stringify([r, result]),
    )
    rules.push(r)
    titles.push(title)
    perEntity.get(id).push(title)
    return view
  }
  for (const e of entities) {
    const { identifier: id, spatialAddress: ancestry } = e
    const p = { application, entityIdentifier: id }
    assert(page(p))
    assert.equal(ancestry.at(-1), id)
    assert.deepEqual(ancestry.slice(0, -1), ids[ancestry.at(-2)]?.spatialAddress ?? [])
    assert.equal(evidence.get(id).code, e.referenceCode)
    pages.push(p)
    perEntity.set(id, [])
    const isolated = isolate.has(id)
    const options = {
      framing: { mode: 'fit' },
      ...(isolated ? { visibility: { scope: 'viewSubject', treatments: ['isolateLevel'] } } : {}),
    }
    const view = add(
      id,
      'Axonometric',
      {
        kind: 'axonometric',
        observerAzimuthDeg: 135,
        observerInclinationDeg: presetAngles.isometricInclinationDeg,
      },
      options,
      angles,
    )
    defaults.push({ application, view })
    add(id, 'Surface Plan', { kind: 'plan', form: 'surface', upAzimuthDeg: 0 }, options)
    if ([tree, forum].includes(id))
      add(
        id,
        'Exploded',
        { kind: 'exploded', separationM: 8, observerAzimuthDeg: 146, observerInclinationDeg: 22 },
        undefined,
        angles,
      )
    if (ancestry.length === 4 && ancestry[2] === tree)
      add(
        id,
        'Walkthrough',
        {
          kind: 'walkthrough',
          movementMethod: 'free',
          navigationContext: interiorContext,
          start: defaultStart(id, interiorContext),
        },
        {},
      )
    if (e.referenceCode === 'ECO-LVL-000003')
      add(id, 'Cut Plan', { kind: 'plan', form: 'cut', upAzimuthDeg: 0, cutElevationM: 11.2 })
    if (id === dome) {
      const { x: cx, y: cy, base_z } = site.allocations.B07
      const a = domePlan.yaw,
        c = Math.cos(a),
        s = Math.sin(a),
        h = domePlan.seatPitch / 2
      const pos = (x, y, z) => ({
        frame: 'EC-LOCAL',
        unit: 'm',
        x: cx + c * x - s * y,
        y: cy + s * x + c * y,
        z: base_z + z,
      })
      add(id, 'Entrance-down Surface Plan', {
        kind: 'plan',
        form: 'surface',
        upAzimuthDeg: presetAngles.domeEntranceUpAzimuthDeg,
      })
      for (const [label, x, y, z, yaw, pitch] of [
        ['Entry', 0, -8.85, 1.62, 0, 0.14],
        [
          'Seat',
          domePlan.seatRadius * Math.cos(h),
          domePlan.seatRadius * Math.sin(h),
          1.24,
          -Math.PI / 2,
          0.34,
        ],
        ['Path', -5.98, 0, 1.62, -Math.PI / 2, 0.03],
      ]) {
        add(
          id,
          'Perspective · ' + label,
          {
            kind: 'perspective',
            viewpoint: pos(x, y, z),
            focus: pos(
              x + Math.sin(yaw) * Math.cos(pitch),
              y + Math.cos(yaw) * Math.cos(pitch),
              z + Math.sin(pitch),
            ),
            verticalFieldOfViewDeg: 76,
          },
          {},
        )
      }
    }
    const counts = (rankCounts[evidence.get(id).rank] ??= { pages: 0, rules: 0 })
    counts.pages++
    counts.rules += perEntity.get(id).length
  }
  assert.equal(perEntity.size, 388)
  assert.equal(rules.length, 788)

  assert.equal(
    rules.filter((r) => r.view.visibility?.treatments?.includes('isolateLevel')).length,
    10,
  )

  const planned = {
    application,
    applicationBuild: 'v1-baseline',
    modelRevision: revision,
    renderingConfiguration: 'review-only',
    complete: false,
    evidenceId: null,
    rules,
  }
  assert(ruleSet(planned), JSON.stringify(ruleSet.errors))

  return {
    revision,
    audit,
    existingPaths,
    entities,
    tree,
    dome,
    geometry,
    isolate,
    presetAngles,
    pages,
    defaults,
    rules,
    titles,
    rankCounts,
    perEntity,
    planned,
  }
}
