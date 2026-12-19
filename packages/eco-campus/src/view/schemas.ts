import { freezeData } from '../core/register.js'
import representation from '../../assets/view/representation.schema.json' with { type: 'json' }
import view from '../../assets/view/view.schema.json' with { type: 'json' }
import visibility from '../../assets/view/visibility.schema.json' with { type: 'json' }
import preset from '../../assets/view/view-preset.schema.json' with { type: 'json' }
import defaultView from '../../assets/view/default-view.schema.json' with { type: 'json' }
import { navigationSchemas, spatialIdentitySchema } from '../navigation/schemas.js'

type Schema = Readonly<Record<string, unknown> & { $id: string }>
export const representationSchema: Schema = freezeData(representation)
export const viewSchema: Schema = freezeData(view)
export const visibilitySchema: Schema = freezeData(visibility)
export const viewPresetSchema: Schema = freezeData(preset)
export const defaultViewSchema: Schema = freezeData(defaultView)
export const viewSchemas: readonly Schema[] = Object.freeze([
  representationSchema,
  visibilitySchema,
  viewSchema,
  viewPresetSchema,
  defaultViewSchema,
])
/** Complete offline Draft 2020-12 registration set, including unchanged v1 dependencies. */
export const viewSchemaSet: readonly Schema[] = Object.freeze([
  spatialIdentitySchema,
  ...navigationSchemas,
  ...viewSchemas,
])
