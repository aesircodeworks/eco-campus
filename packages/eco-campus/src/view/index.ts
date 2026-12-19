import {
  spatialIdentities,
  levelIdentities,
  levelsForFacility,
  requireFacilityIdentity,
  spaceIdentities,
} from '../core/identities.js'
import {
  resolveNavigationEndpoint,
  resolveNavigationPoint,
  navigationTransition,
  exteriorRecords,
  interiorGraph,
} from '../navigation/register.js'
import type {
  Assessment,
  Checks,
  Environment,
  Evidence,
  Plane,
  Representation,
  View,
  ViewPreset,
  Walkthrough,
  DefaultView,
} from './types.js'
export * from './types.js'

/** Authoring only. Call this when the author omitted an Endpoint. Never
 * retry an invalid explicit Endpoint with a default or a legacy key. */
export function defaultStart(entityIdentifier: string, context: Walkthrough['navigationContext']) {
  const id = entityIdentifier.toLowerCase()
  const graph = context.graph === 'exterior' ? exteriorRecords : interiorGraph
  const rule = graph.defaults.find((d) => d.entityIdentifier === id)
  return rule && resolveNavigationEndpoint(context, rule.endpoint)
}

/** D15 · strict signed distances in EC-LOCAL metres. Excludes Area and angle tests. */
export const viewDistanceToleranceM = 1e-6
export const isometricInclinationDeg = (Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI
export function cameraProjection(kind: Representation['kind']) {
  return kind === 'perspective' || kind === 'walkthrough' ? 'perspective' : 'orthographic'
}

// Avoid tiny nonzero cardinal components turning edge-on surfaces into silhouettes.
export function bearing(deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  return [deg % 180 === 0 ? 0 : Math.sin(a), deg % 180 === 90 ? 0 : Math.cos(a)]
}
export function cuttingPlane(r: Representation): Plane | undefined {
  if (r.kind === 'plan' && r.form === 'cut') return { normal: [0, 0, 1], offset: r.cutElevationM }
  if (r.kind === 'section') {
    const [x, y] = bearing(r.normalAzimuthDeg)
    return { normal: [x, y, 0], offset: x * r.point.x + y * r.point.y }
  }
}
export function displayOffset(index: number, separationM: number) {
  if (
    !Number.isSafeInteger(index) ||
    index < 0 ||
    !Number.isFinite(separationM) ||
    separationM <= 0 ||
    !Number.isFinite(index * separationM)
  )
    throw RangeError('Invalid Level separation')
  return index * separationM
}

/** Display order only. The frozen register is sorted by Reference Code. */
export function explodedLevels(facilityIdentifier: string, separationM: number) {
  const id = facilityIdentifier.toLowerCase()
  if (spatialIdentities[id]?.spatialAddress.length !== 3 || levelsForFacility(id).length < 2)
    throw RangeError('Exploded requires a multilevel Facility')
  return [...levelsForFacility(id)]
    .sort((a, b) => a.elevationM - b.elevationM)
    .map(({ identifier, elevationM }, i) => ({
      identifier,
      elevationM,
      displayOffsetM: displayOffset(i, separationM),
    }))
}

// A View value is JSON. Normalize only typed IDs, never a Transition key or name.
function canonical<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (k, v) =>
      k.endsWith('Identifier') && typeof v === 'string' ? v.toLowerCase() : v,
    ),
  )
}
function samePosition(r: Representation) {
  return (
    r.kind === 'perspective' &&
    r.viewpoint.x === r.focus.x &&
    r.viewpoint.y === r.focus.y &&
    r.viewpoint.z === r.focus.z
  )
}
function contains(id: string, child: string) {
  return spatialIdentities[child]?.spatialAddress.includes(id) === true
}
function startMatches(id: string, w: Walkthrough) {
  const endpoint = resolveNavigationEndpoint(w.navigationContext, w.start)
  if (!endpoint) return false
  if (endpoint.kind === 'level') return contains(id, endpoint.levelIdentifier)
  if (endpoint.kind === 'point') {
    const point = resolveNavigationPoint(w.navigationContext, endpoint)
    return !!point && contains(id, point.containingIdentifier)
  }
  const transition = navigationTransition(endpoint.transitionKey)!
  const sides: Record<string, { levelIdentifier: string }> = transition.sides
  const level = sides[endpoint.side].levelIdentifier
  const address = spatialIdentities[id].spatialAddress
  // The actual Approach for a Space or Subspace can only be checked at runtime.
  return address.length <= 4
    ? contains(id, level)
    : spaceIdentities[address[4]].spans.includes(level)
}

function registerError({ entityIdentifier: id, representation: r, visibility: v }: View) {
  const address = spatialIdentities[id]?.spatialAddress
  if (!address) return 'Unknown View Subject'
  if (samePosition(r)) return 'Coincident Viewpoint and Focus'
  if (r.kind === 'exploded') {
    if (address.length !== 3 || levelsForFacility(id).length < 2)
      return 'Exploded requires a multilevel Facility'
    if (!Number.isFinite((levelsForFacility(id).length - 1) * r.separationM))
      return 'Non-finite Display Offset'
  }
  if (r.kind === 'walkthrough' && !startMatches(id, r)) return 'Unresolved or unrelated Endpoint'
  if (
    v?.scope === 'ancestor' &&
    (v.ancestorIdentifier === id || !address.includes(v.ancestorIdentifier))
  )
    return 'Scope requires a strict Ancestor'
  if (v?.treatments?.includes('isolateLevel')) {
    if (!address[3] || r.kind === 'exploded') return 'Level isolation requires one Level'
    if (v.treatments.includes('lookThroughOpenings')) {
      const lower = levelsForFacility(address[2]).some(
        (l) =>
          l.elevationM < levelIdentities[address[3]].elevationM &&
          v.scope === 'ancestor' &&
          l.spatialAddress.includes(v.ancestorIdentifier),
      )
      if (!lower) return 'No lower Level in Scope'
    }
  }
}

function geometryChecks(view: View, e: Evidence): [string, boolean | undefined][] {
  const r = view.representation
  const checks: [string, boolean | undefined][] = [['Physical geometry', e.nonempty]]
  const t = view.visibility?.treatments
  if (t?.includes('openShell')) checks.push(['Designated shell', e.removableShell])
  if (t?.includes('lookThroughOpenings')) checks.push(['Physical openings', e.openings])
  const plane = cuttingPlane(r)
  if (plane) checks.push(['Plane crossing', e.crosses?.(plane, viewDistanceToleranceM)])
  if (r.kind === 'plan' && r.form === 'surface') checks.push(['Footprint', e.footprint])
  if (r.kind === 'elevationDrawing')
    checks.push(['Vertical silhouette', e.silhouette?.(r.observerAzimuthDeg)])
  if (r.kind === 'exploded') {
    const levels = explodedLevels(view.entityIdentifier, r.separationM)
    const ids = e.separableLevels?.map((id) => id.toLowerCase())
    checks.push([
      'Independent Level geometry',
      ids &&
        levels.every((l) => ids.includes(l.identifier)) &&
        levels.every((l, i) => !i || levels[i - 1].elevationM < l.elevationM),
    ])
  }
  return checks
}

function assess(view: View, env: Environment): Assessment {
  const reason = registerError(view)
  if (reason) return { stage: 'register', status: 'invalid', reason }
  const checks = geometryChecks(view, env.geometry?.(view) ?? {})
  const failed = checks.find(([, ok]) => ok === false) ?? checks.find(([, ok]) => ok === undefined)
  if (failed)
    return {
      view,
      stage: 'geometry',
      status: failed[1] === false ? 'invalid' : 'unverified',
      reason: failed[0],
    }
  const stage = 'runtime'
  const capable = env.supports?.(view)
  if (!capable)
    return {
      view,
      stage,
      status: capable === false ? 'unsupported' : 'unverified',
      reason: 'Application Capability',
    }
  const r = view.representation
  if (r.kind === 'walkthrough') {
    const movement = env.movement?.(r)
    if (!movement?.available)
      return {
        view,
        stage,
        status: movement ? 'unavailable' : 'unverified',
        reason: 'Navigation evaluation',
      }
    if (
      r.start.kind === 'side' &&
      spatialIdentities[view.entityIdentifier].spatialAddress.length > 4
    ) {
      const hit = movement.approachEntityIdentifier
      if (!hit || !spatialIdentities[hit.toLowerCase()])
        return { view, stage, status: 'unverified', reason: 'Missing Approach association' }
      if (!contains(view.entityIdentifier, hit.toLowerCase()))
        return { view, stage, status: 'unavailable', reason: 'Approach outside View Subject' }
    }
  }
  return { stage, status: 'valid', view, reason: 'All stages passed' }
}

export function createViewValidator(check: Checks) {
  function validate(value: unknown, env: Environment = {}): Assessment {
    if (!check.view(value)) return { stage: 'schema', status: 'invalid', reason: 'View shape' }
    return assess(canonical(value as View), env)
  }
  function validatePreset(value: unknown) {
    if (!check.preset(value)) return false
    const p = canonical(value as ViewPreset)
    if (p.entityIdentifier && !spatialIdentities[p.entityIdentifier]) return false
    const r = p.parameters
    const preset = /^Isometric (NE|SE|SW|NW)$/.exec(p.name)
    if (preset) {
      const expected = 45 + 90 * ['NE', 'SE', 'SW', 'NW'].indexOf(preset[1])
      return (
        !p.entityIdentifier &&
        r.kind === 'axonometric' &&
        r.observerAzimuthDeg === expected &&
        r.observerInclinationDeg === isometricInclinationDeg
      )
    }
    if (r.kind === 'plan' && r.form === 'surface' && 'cutElevationM' in r) return false
    if (p.name === 'North-up')
      return !p.entityIdentifier && r.kind === 'plan' && r.upAzimuthDeg === 0
    if (p.name === 'South')
      return !p.entityIdentifier && r.kind === 'elevationDrawing' && r.observerAzimuthDeg === 180
    if (p.name === 'Tree Building Exploded')
      return (
        p.entityIdentifier === requireFacilityIdentity('ECO-FAC-000001').identifier &&
        r.kind === 'exploded' &&
        r.separationM === 8 &&
        r.observerAzimuthDeg === 146 &&
        r.observerInclinationDeg === 22
      )
    if (
      ['Dome Entry', 'Dome Seat', 'Dome Path'].includes(p.name) &&
      (r.kind !== 'perspective' ||
        !r.viewpoint ||
        !r.focus ||
        p.entityIdentifier !== requireFacilityIdentity('ECO-FAC-000007').identifier)
    )
      return false
    if (r.kind === 'perspective' && r.focus && r.viewpoint) {
      const { x, y, z } = r.focus
      if (x === r.viewpoint.x && y === r.viewpoint.y && z === r.viewpoint.z) return false
    }
    if (
      r.kind === 'walkthrough' &&
      r.navigationContext &&
      r.start &&
      !resolveNavigationEndpoint(r.navigationContext, r.start)
    )
      return false
    return true
  }
  return {
    validate,
    validatePreset,
    validateRepresentation(value: unknown) {
      return check.representation(value) && !samePosition(value as Representation)
    },
    applyPreset(value: unknown, preset: unknown, env: Environment = {}): Assessment {
      if (!check.view(value) || !validatePreset(preset))
        return { stage: 'schema', status: 'invalid', reason: 'Invalid View or Preset' }
      const base = canonical(value as View),
        p = canonical(preset as ViewPreset)
      if (
        (p.entityIdentifier && p.entityIdentifier !== base.entityIdentifier) ||
        p.parameters.kind !== base.representation.kind
      )
        return { stage: 'register', status: 'invalid', reason: 'Preset restriction' }
      // A Surface Plan cannot inherit the outgoing Cut Plan's elevation.
      // If the Preset supplied one itself, validatePreset already rejected it.
      if (
        base.representation.kind === 'plan' &&
        p.parameters.kind === 'plan' &&
        p.parameters.form === 'surface'
      ) {
        const upAzimuthDeg = p.parameters.upAzimuthDeg ?? base.representation.upAzimuthDeg
        return validate(
          { ...base, representation: { kind: 'plan', form: 'surface', upAzimuthDeg } },
          env,
        )
      }
      const rep = { ...base.representation, ...p.parameters }
      return validate({ ...base, representation: rep }, env)
    },
    validateDefaults(values: readonly unknown[], env: Environment = {}): Assessment[] {
      const seen = new Set<string>()
      return values.map((value): Assessment => {
        if (!check.defaultView(value))
          return { stage: 'schema', status: 'invalid', reason: 'Default View shape' }
        const item = canonical(value as DefaultView),
          key = JSON.stringify([item.application, item.view.entityIdentifier])
        if (seen.has(key))
          return { stage: 'register', status: 'invalid', reason: 'Duplicate Default View' }
        seen.add(key)
        return validate(item.view, env)
      })
    },
  }
}
