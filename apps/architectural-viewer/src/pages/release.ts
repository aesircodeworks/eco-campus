import { levelsForFacility, spatialIdentities } from '@aesircodeworks/eco-campus/core'
import { viewDistanceToleranceM, type Environment, type View } from '@aesircodeworks/eco-campus/view'
import { application } from './register'
import { declaredRules } from './views'
import { createPageResolver } from './resolver'
import record from '../../verification/isometric.json' with { type: 'json' }
import type { activeBuild } from '../../scripts/page-release'

type Audit = ReturnType<typeof activeBuild> & {
  subjects: number
  isolatedSubjects: string[]
  standard: Omit<View, 'entityIdentifier'>
  isolated: Omit<View, 'entityIdentifier'>
  north: View['representation']
  angles: string[]
  additional: typeof declaredRules
}

// Independent profiles measured in the offline browser, including the exact
// exception list. Never infer evidence from which buttons the viewer displays.
export function defaultResolver(active: ReturnType<typeof activeBuild>, movement?: Environment['movement']) {
  const { standard, isolated, isolatedSubjects, subjects, north, angles, additional, ...stamp } =
    record as unknown as Audit
  const identities = Object.values(spatialIdentities)
  if (subjects !== identities.length || !north || !angles || !additional ||
    stamp.applicationBuild !== active.applicationBuild ||
    stamp.modelRevision !== active.modelRevision ||
    stamp.renderingConfiguration !== active.renderingConfiguration ||
    stamp.evidenceId !== active.evidenceId) return createPageResolver()

  const verified = identities.flatMap(({ identifier: entityIdentifier }) => {
    const view = { entityIdentifier, ...(isolatedSubjects.includes(entityIdentifier) ? isolated : standard) }
    return [
      { application, view, variableParameters: angles },
      { application, view: { ...view, representation: north }, variableParameters: [] },
    ]
  }).concat(additional)
  const split = new Set<string>()
  const cuts = new Map<string, number>()
  for (const { view: { entityIdentifier, representation: r } } of additional) {
    if (r.kind === 'exploded') split.add(entityIdentifier)
    if (r.kind === 'plan' && r.form === 'cut') cuts.set(entityIdentifier, r.cutElevationM)
  }
  return createPageResolver({
    geometry: ({ entityIdentifier: id }) => ({
      nonempty: true,
      footprint: true,
      separableLevels: split.has(id) ? levelsForFacility(id).map((l) => l.identifier) : undefined,
      crosses: (plane, tolerance) =>
        plane.normal[2] === 1 && cuts.get(id) === plane.offset && tolerance === viewDistanceToleranceM
          ? true : undefined,
    }),
    movement,
    release: {
      active,
      ruleSet: { ...active, complete: true, rules: declaredRules },
      currentEvidence: { ...stamp, complete: true, rules: verified },
    },
  })
}
