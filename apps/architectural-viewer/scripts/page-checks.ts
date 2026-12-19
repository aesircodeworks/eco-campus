// Resolve the frozen schemas once at build time. Node tests use the same compiler.
import { Ajv2020 } from 'ajv/dist/2020.js'
import standaloneCode from 'ajv/dist/standalone/index.js'
import {
  viewSchemaSet,
  viewSchema,
  representationSchema,
  defaultViewSchema,
  viewPresetSchema,
} from '@aesircodeworks/eco-campus/view/schemas'
import page from '../contracts/page.schema.json' with { type: 'json' }
import address from '../contracts/page-address.schema.json' with { type: 'json' }
import ruleSet from '../contracts/capability-rule-set.schema.json' with { type: 'json' }
import capability from '../contracts/viewer-capability.schema.json' with { type: 'json' }

const names = {
  page: page.$id,
  address: address.$id,
  ruleSet: ruleSet.$id,
  view: viewSchema.$id,
  defaultView: defaultViewSchema.$id,
  representation: representationSchema.$id,
  preset: viewPresetSchema.$id,
}
function compiler() {
  const ajv = new Ajv2020({
    strict: true,
    ownProperties: true,
    inlineRefs: false,
    code: { source: true, esm: true },
  })
  for (const schema of [...viewSchemaSet, page, address, capability, ruleSet]) ajv.addSchema(schema)
  return ajv
}

export function compileChecks() {
  const ajv = compiler()
  function get(name: keyof typeof names) {
    const check = ajv.getSchema(names[name])
    if (!check || '$async' in check) throw Error('Missing synchronous schema ' + name)
    return (value: unknown): boolean => check(value) === true
  }
  return {
    page: get('page'),
    address: get('address'),
    ruleSet: get('ruleSet'),
    view: get('view'),
    defaultView: get('defaultView'),
    representation: get('representation'),
    preset: get('preset'),
  }
}

export function browserChecks() {
  // Ajv emits CommonJS references for runtime helpers even in standalone ESM output.
  // Import just the helpers that occur, never the compiler or a dynamic Function.
  const imports = new Set<string>()
  const code = standaloneCode(compiler(), names).replace(
    /require\("ajv\/dist\/runtime\/(\w+)"\)\.default/g,
    (_, name: string) => {
      imports.add(`import helper_${name} from 'ajv/dist/runtime/${name}.js'`)
      return `(helper_${name}.default ?? helper_${name})`
    },
  )
  if (code.includes('require(')) throw Error('Unhandled standalone validator dependency')
  return [...imports, code, `export const checks = { ${Object.keys(names).join(',')} }`].join('\n')
}
