import { spatialIdentities } from '@aesircodeworks/eco-campus/core'
import { application, pageRegister } from './register'
import { createPageResolver } from './resolver'
import evidence from '../../verification/isometric.json' with { type: 'json' }
import type { activeBuild } from '../../scripts/page-release'

// The browser audit stores two exact parameter profiles and their partition
// of the measured model. Expand that record independently of the live defaults.
export function defaultResolver(active: ReturnType<typeof activeBuild>) {
  const { standard, isolated, isolatedSubjects, subjects, ...stamp } = evidence
  const identities = Object.values(spatialIdentities)
  const matches =
    subjects === identities.length &&
    stamp.applicationBuild === active.applicationBuild &&
    stamp.modelRevision === active.modelRevision &&
    stamp.renderingConfiguration === active.renderingConfiguration &&
    stamp.evidenceId === active.evidenceId
  if (!matches) return createPageResolver()
  const verified = identities.map(({ identifier: entityIdentifier }) => ({
    application,
    view: {
      entityIdentifier,
      ...(isolatedSubjects.includes(entityIdentifier) ? isolated : standard),
    },
    variableParameters: [],
  }))
  const rules = pageRegister.pages.map((page) => ({
    ...pageRegister.defaultView(page)!,
    variableParameters: [],
  }))
  return createPageResolver({
    // Every measured subject in this exact model passed the physical surface
    // test. No evidence is implied for arbitrary cuts, silhouettes or openings.
    geometry: ({ entityIdentifier }) =>
      spatialIdentities[entityIdentifier] ? { nonempty: true } : undefined,
    release: {
      active,
      ruleSet: { ...active, complete: true, rules },
      currentEvidence: { ...stamp, complete: true, rules: verified },
    },
  })
}
