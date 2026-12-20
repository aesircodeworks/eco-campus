import { site, spatialIdentities } from '@aesircodeworks/eco-campus/core'
import { domePlan } from '@aesircodeworks/eco-campus/destination'
import { interiorContext } from '@aesircodeworks/eco-campus/navigation'
import { defaultStart, type Position, type Representation, type View } from '@aesircodeworks/eco-campus/view'
import { application, pageRegister, type Page } from './register'
import { canonical, encodePageAddress } from './address'

export type Choice = { name: string; view: View; variableParameters: string[] }
const angles = ['observerAzimuthDeg', 'observerInclinationDeg']
const entrance = 53.13010235415598

function choicesFor(page: Page) {
  const base = pageRegister.defaultView(page)!.view
  const { entityIdentifier } = base
  const { referenceCode: code, spatialAddress } = spatialIdentities[entityIdentifier]
  const result: Choice[] = [{ name: 'Axonometric', view: base, variableParameters: angles }]
  const add = (name: string, representation: Representation, fit = true) => {
    const view: View = {
      entityIdentifier,
      representation,
      visualStyle: 'whiteModel',
      ...(fit ? { framing: { mode: 'fit' as const } } : {}),
    }
    result.push({ name, view, variableParameters: representation.kind === 'exploded' ? angles : [] })
  }
  result.push({
    name: 'Surface Plan',
    view: { ...base, representation: { kind: 'plan', form: 'surface', upAzimuthDeg: 0 } },
    variableParameters: [],
  })
  if (code === 'ECO-FAC-000001' || code === 'ECO-FAC-000006') {
    add('Exploded', {
      kind: 'exploded', separationM: 8, observerAzimuthDeg: 146, observerInclinationDeg: 22,
    })
  }
  if (spatialAddress.length === 4 && spatialAddress[2] === interiorContext.facilityIdentifier) {
    const start = defaultStart(entityIdentifier, interiorContext)
    if (!start) throw Error('Missing interior start for ' + code)
    add('Walkthrough', {
      kind: 'walkthrough', movementMethod: 'free', navigationContext: interiorContext, start,
    }, false)
  }
  if (code === 'ECO-LVL-000003') {
    add('Cut Plan · 11.2 m', { kind: 'plan', form: 'cut', upAzimuthDeg: 0, cutElevationM: 11.2 })
  }
  if (code === 'ECO-FAC-000007') {
    add('Surface Plan · Entrance down', { kind: 'plan', form: 'surface', upAzimuthDeg: entrance })
    const origin = site.allocations.B07
    const c = Math.cos(domePlan.yaw), s = Math.sin(domePlan.yaw)
    const local = (x: number, y: number, z: number): Position => ({
      frame: 'EC-LOCAL', unit: 'm',
      x: origin.x + c * x - s * y,
      y: origin.y + s * x + c * y,
      z: origin.base_z + z,
    })
    function station(name: string, x: number, y: number, z: number, yaw: number, pitch: number) {
      add('Perspective · ' + name, {
        kind: 'perspective', verticalFieldOfViewDeg: 76,
        viewpoint: local(x, y, z),
        focus: local(
          x + Math.sin(yaw) * Math.cos(pitch),
          y + Math.cos(yaw) * Math.cos(pitch),
          z + Math.sin(pitch),
        ),
      }, false)
    }
    const half = domePlan.seatPitch / 2
    station('Entry', 0, -8.85, 1.62, 0, 0.14)
    station('Seat', domePlan.seatRadius * Math.cos(half), domePlan.seatRadius * Math.sin(half),
      1.24, -Math.PI / 2, 0.34)
    station('Path', -5.98, 0, 1.62, -Math.PI / 2, 0.03)
  }
  return result
}

const choices = new Map(pageRegister.pages.map((p) => [p.entityIdentifier, choicesFor(p)]))
export function viewChoices(id: string) {
  return choices.get(id) ?? []
}
export const declaredRules = Array.from(choices.values()).flatMap((items) =>
  items.map(({ view, variableParameters }) => ({ application, view, variableParameters })),
)

export function selectedChoice(view: View) {
  const r = view.representation
  return viewChoices(view.entityIdentifier).find((item) => {
    if (item.variableParameters.length) return item.view.representation.kind === r.kind
    return JSON.stringify(canonical(item.view)) === JSON.stringify(canonical(view))
  })
}

export function viewURL(view: View) {
  return encodePageAddress({ version: 1, view })
}
