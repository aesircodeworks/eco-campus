import type { NavigationContext, NavigationEndpoint } from '../navigation/register.js'

export type Position = { frame: 'EC-LOCAL'; unit: 'm'; x: number; y: number; z: number }
type Inclined = { observerAzimuthDeg: number; observerInclinationDeg: number; focus?: Position }
export type Walkthrough = {
  kind: 'walkthrough'
  navigationContext: NavigationContext
  start: NavigationEndpoint
  movementMethod: 'free' | 'guided'
  initialHeadingDeg?: number
  initialPitchDeg?: number
}
export type Representation =
  | { kind: 'perspective'; viewpoint: Position; focus: Position; verticalFieldOfViewDeg: number }
  | ({ kind: 'axonometric' } & Inclined)
  | { kind: 'plan'; form: 'surface'; upAzimuthDeg: number }
  | { kind: 'plan'; form: 'cut'; upAzimuthDeg: number; cutElevationM: number }
  | { kind: 'elevationDrawing'; observerAzimuthDeg: number }
  | { kind: 'section'; point: Position; normalAzimuthDeg: number }
  | ({ kind: 'exploded'; separationM: number } & Inclined)
  | Walkthrough

export type Visibility = (
  { scope: 'viewSubject' } | { scope: 'ancestor'; ancestorIdentifier: string }
) & {
  treatments?: ('isolateLevel' | 'openShell' | 'lookThroughOpenings')[]
  hiddenGroups?: ('dome' | 'trees' | 'people' | 'furniture' | 'facade')[]
  annotations?: 'labels'[]
}
export type View = {
  entityIdentifier: string
  representation: Representation
  visibility?: Visibility
  framing?: { mode: 'fit' }
  visualStyle?: 'whiteModel'
}
type ParametersFor<R extends Representation> = R extends Representation
  ? Pick<R, 'kind'> & Partial<R>
  : never
export type ViewPreset = {
  name: string
  entityIdentifier?: string
  parameters: ParametersFor<Representation>
}
export type DefaultView = { application: string; view: View }

/** Supply offline schema checks, e.g. compiled with Ajv 2020. No validator in the viewer bundle. */
export type Checks = {
  view: (input: unknown) => boolean
  representation: (input: unknown) => boolean
  preset: (input: unknown) => boolean
  defaultView: (input: unknown) => boolean
}

export type Evidence = {
  // Use only the physical geometry of the requested Entity and its descendants.
  nonempty?: boolean
  footprint?: boolean
  silhouette?: (observerAzimuthDeg: number) => boolean | undefined
  crosses?: (plane: Plane, toleranceM: number) => boolean | undefined
  separableLevels?: readonly string[]
  removableShell?: boolean
  openings?: boolean
}
export type Plane = { normal: readonly [number, number, number]; offset: number }
export type Environment = {
  geometry?: (view: View) => Evidence | undefined
  supports?: (view: View) => boolean | undefined
  // Caller evaluates the frozen policies and current operational state on the resolved graph.
  movement?: (
    view: Walkthrough,
  ) => { available: boolean; approachEntityIdentifier?: string } | undefined
}
export type Assessment = {
  status: 'invalid' | 'unverified' | 'unsupported' | 'unavailable' | 'valid'
  stage: 'schema' | 'register' | 'geometry' | 'runtime'
  reason: string
  view?: View
}
