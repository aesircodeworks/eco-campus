import { Ajv2020 } from 'ajv/dist/2020.js'
import {
  viewSchemaSet,
  viewSchema,
  representationSchema,
  viewPresetSchema,
  defaultViewSchema,
} from '../../src/view/schemas.js'
import { createViewValidator } from '../../src/view/index.js'

const ajv = new Ajv2020({ strict: true, ownProperties: true, allErrors: true })
for (const schema of viewSchemaSet) ajv.addSchema(schema)
function compile(s: { $id: string }) {
  const fn = ajv.getSchema(s.$id)
  if (!fn) throw Error(s.$id)
  return fn
}
export const checks = {
  view: compile(viewSchema),
  representation: compile(representationSchema),
  preset: compile(viewPresetSchema),
  defaultView: compile(defaultViewSchema),
}
export const validator = createViewValidator(checks)
