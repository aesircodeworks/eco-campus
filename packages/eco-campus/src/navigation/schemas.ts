import { freezeData } from '../core/register.js'
import identity from '../../assets/identity/spatial-identity.schema.json' with { type: 'json' }
import accessPolicy from '../../assets/navigation/access-policy.schema.json' with { type: 'json' }
import approach from '../../assets/navigation/approach.schema.json' with { type: 'json' }
import compatibility from '../../assets/navigation/compatibility.schema.json' with { type: 'json' }
import connection from '../../assets/navigation/connection.schema.json' with { type: 'json' }
import defaultResolution from '../../assets/navigation/default-resolution.schema.json' with { type: 'json' }
import endpoint from '../../assets/navigation/endpoint.schema.json' with { type: 'json' }
import individualGrant from '../../assets/navigation/individual-grant.schema.json' with { type: 'json' }
import movementProfile from '../../assets/navigation/movement-profile.schema.json' with { type: 'json' }
import navigationContext from '../../assets/navigation/navigation-context.schema.json' with { type: 'json' }
import navigationPoint from '../../assets/navigation/navigation-point.schema.json' with { type: 'json' }
import navigationReference from '../../assets/navigation/navigation-reference.schema.json' with { type: 'json' }
import navigationRegister from '../../assets/navigation/navigation-register.schema.json' with { type: 'json' }
import physicalPosition from '../../assets/navigation/physical-position.schema.json' with { type: 'json' }
import route from '../../assets/navigation/route.schema.json' with { type: 'json' }
import routeEvaluation from '../../assets/navigation/route-evaluation.schema.json' with { type: 'json' }
import routeRequest from '../../assets/navigation/route-request.schema.json' with { type: 'json' }
import transition from '../../assets/navigation/transition.schema.json' with { type: 'json' }

// This entry point is opt-in. The runtime graphs do not need to load a validator.
type Schema = Readonly<Record<string, unknown> & { $id: string }>
export const spatialIdentitySchema: Schema = freezeData(identity)
export const navigationSchemas: readonly Schema[] = freezeData([
  accessPolicy,
  approach,
  compatibility,
  connection,
  defaultResolution,
  endpoint,
  individualGrant,
  movementProfile,
  navigationContext,
  navigationPoint,
  navigationReference,
  navigationRegister,
  physicalPosition,
  route,
  routeEvaluation,
  routeRequest,
  transition,
])
