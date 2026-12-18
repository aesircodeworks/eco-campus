import { ViewLink } from '@/components/ViewLink'
import { Children, type ReactNode } from 'react'
import * as T from 'three'
import type { XYZ } from '@aesircodeworks/eco-campus/core'

import { csv, months } from '@aesircodeworks/eco-campus/coordination'
import {
  descendantColumns,
  closedInRain,
  restoreDetail,
  syncDestination,
  facilities,
  siteIdentity,
  zoneIdentities,
  levelIdentities,
  spaceIdentities,
  subspaceIdentities,
  spacesForLevel,
  subspacesForSpace,
  requireFacility,
  placeModel,
  stops,
  destinationSite,
  destinationSession,
  route,
  forumRamp,
  aircraft,
  roles,
  devices,
  surfaces,
  laneCheck,
  domeRunoff,
  corridors,
  balance,
  balanceCSV,
  sceneCost,
  type Role,
} from '@aesircodeworks/eco-campus/destination'
import { type Stage, amber, blue, green } from './stage'
import {
  type Screen,
  opts,
  pair,
  bar,
  button,
  nextPair,
  m,
  mwh,
  rows,
  note,
  num,
  keys,
  eyebrow,
} from './ui'
export const campusModes = {
  places: 'Facilities',
  journey: 'Routes',
  resources: 'Systems',
  handoff: 'Handoff',
}
const paths: Record<string, [string, string, string, Role]> = {
  visitor: ['Arrival walk', 'A1', 'E01', 'visitor'],
  passenger: ['Aircraft to reception', 'A2', 'A1', 'hosted'],
  cargo: ['Cargo to stores', 'cargo', 'S1.inside', 'service'],
  freight: ['Freight to north lane', 'dispatch', 'cart-lane', 'service'],
  resident: ['Lodge to north lane', 'V1', 'home-lane', 'resident'],
  home: ['Home to care', 'H17.inside', 'V2.inside', 'resident'],
  field: ['Field spur', 'spur', 'B1', 'hosted'],
  sample: ['Lab to instruments', 'B03.sample', 'B2', 'service'],
  dry: ['L00 demonstration', 'A1', 'E01', 'hosted'],
  food: ['Greenhouse to cold store', 'F1.inside', 'F3.inside', 'service'],
  focus: ['Core to quiet desks', 'E01', 'B02.inside', 'visitor'],
  deck: ['Lounge to deck', 'B04.inside', 'B05.inside', 'visitor'],
  dome: ['Hosted dome visit', 'A1', 'B07.inside', 'hosted'],
  stage: ['Forum ramp', 'E06', 'bowl', 'visitor'],
  exit: ['Forum stair', 'bowl', 'west-exit', 'visitor'],
  custom: ['Choose endpoints', 'A1', 'E01', 'visitor'],
}
const initial = {
  building: requireFacility('B02').identifier,
  roof: 'off',
  weather: 'dry',
  itinerary: 'visitor',
  direction: 'out',
  scope: 'route',
  month: 'all',
  case: 'reference',
  role: 'visitor',
  from: 'A1',
  to: 'E01',
  access: 'walk',
  system: 'energy',
  command: 'D01.vents',
  focus: '0',
}
export function campusStudy(s: Stage) {
  const c = s.model,
    session = destinationSession(c)
  const cache = new Map<string, ReturnType<typeof balance>>()
  const state = { ...initial }
  const list = Object.values(facilities)
  const names = Object.fromEntries(
    list.map((p) => [p.identifier, p.referenceCode + ' · ' + p.name]),
  )
  function stopLabel(key: string, compact = false) {
    const identifier = stops.get(key)?.facilityIdentifier
    if (!identifier) return key
    const facility = facilities[identifier]
    const label = compact ? facility.referenceCode : names[identifier]
    if (key === facility.legacyKey) return label
    if (key === facility.legacyKey + '.inside') return label + ' · Interior'
    if (key === facility.legacyKey + '.sample') return label + ' · Sampling'
    return key
  }
  const stopNames = Object.fromEntries([...stops.keys()].map((key) => [key, stopLabel(key)]))
  let site: ReturnType<typeof destinationSite> | undefined,
    unit: ReturnType<typeof placeModel> | undefined
  let saved = session.snapshot(),
    event = 'Ready',
    step = 0,
    current = ''
  const baseline = session.snapshot()
  const undo = session.on((e) => (event = e.action + ' · ' + e.id))
  const role = () => state.role as Role
  const wet = () => state.weather === 'wet'
  function input(k: string, v: string) {
    if (k === 'building') v = requireFacility(v).identifier
    if (Object.hasOwn(state, k)) state[k as keyof typeof state] = v
    if (k === 'weather') session.weather(wet())
    if (k !== 'scope') step = 0
    if (k === 'gate') {
      c.interact('E01', v === 'open' ? 'open' : 'close')
      c.update(2)
    }
  }
  function cmd(key: string) {
    if (key === 'prev' || key === 'next') {
      const d = key === 'next' ? 1 : -1
      if (current === 'places')
        state.building =
          list[
            (list.findIndex((p) => p.identifier === state.building) + d + list.length) % list.length
          ].identifier
      else step = (step + d + 11) % 11
    }
    if (key === 'save') {
      saved = session.snapshot()
      event = 'Snapshot saved'
    }
    if (key === 'restore') {
      session.restore(saved)
      state.weather = saved.wet ? 'wet' : 'dry'
    }
    if (key === 'toggle') {
      const k = state.command as keyof typeof saved.devices
      if (!session.control(k, !session.snapshot().devices[k], role()))
        event = 'Blocked · check role or rain'
    }
    if (key === 'arrive' || key === 'depart') {
      const kind = role() === 'service' ? 'cargo' : 'passenger'
      if (!session.transfer(key, kind, kind, 'external', kind === 'passenger' ? 12 : 1))
        event = 'Blocked · check arrival state'
    }
    if (key === 'reset') {
      session.restore(baseline)
      saved = baseline
      Object.assign(state, initial)
      event = 'Ready'
      step = 0
    }
  }
  function context(distant = false) {
    syncDestination(c, distant)
  }
  function full(center: XYZ, roof = true, raining = wet(), near = false) {
    site ??= destinationSite()
    site.focus(center, near ? 90 : 50, {
      roof,
      wet: raining,
      vent: session.snapshot().devices['D01.vents'],
    })
    s.showExternal(site.root)
    context(!near && Math.hypot(center[0], center[1]) > 50)
    return site
  }
  function render(mode: string): Screen {
    current = mode
    restoreDetail(c)
    unit?.dispose()
    unit = undefined
    const sections: ReactNode[] = []
    let title = '',
      subtitle = '',
      rail: ReactNode = null,
      filename = 'P10.9-Places'
    let download = () =>
      csv([
        [
          'identifier',
          'referenceCode',
          'legacyKey',
          'zone',
          'name',
          'stage',
          'access',
          'capacity',
          'east',
          'north',
          'level',
          'entry_x',
          'entry_y',
          'entry_z',
          'brief',
          'siteIdentifier',
          'siteReferenceCode',
          'zoneIdentifier',
          'zoneReferenceCode',
          'zoneName',
          'spatialAddress',
          'levelIdentifiers',
          'levelReferenceCodes',
          'spaceIdentifiers',
          'spaceReferenceCodes',
          'subspaceIdentifiers',
          'subspaceReferenceCodes',
        ],
        ...list.map((p) => [
          p.identifier,
          p.referenceCode,
          p.legacyKey,
          p.zone,
          p.name,
          p.phase,
          p.access,
          p.capacity,
          ...p.center,
          ...p.entry,
          p.brief,
          p.siteIdentifier,
          siteIdentity.referenceCode,
          p.zoneIdentifier,
          zoneIdentities[p.zoneIdentifier].referenceCode,
          zoneIdentities[p.zoneIdentifier].name,
          JSON.stringify(p.spatialAddress),
          JSON.stringify(p.levelIdentifiers),
          JSON.stringify(p.levelIdentifiers.map((id) => levelIdentities[id].referenceCode)),
          ...descendantColumns(p.levelIdentifiers),
        ]),
      ])
    const weather = bar({ dry: 'Dry', wet: 'Rain' }, state.weather, 'weather=')
    let id = mode,
      at: XYZ = [0, -8, 5],
      span = 175
    if (mode === 'places') {
      const p = facilities[state.building],
        zone = zoneIdentities[p.zoneIdentifier],
        closed = wet() && closedInRain(p.identifier),
        roof = state.roof === 'on'
      at = [...p.center]
      at[2] += p.size[2] * 0.32
      span = Math.max(...p.size) * 1.53
      id += p.identifier
      title = p.phase + ' · ' + p.referenceCode
      subtitle = p.name
      sections.push(
        <>
          {opts('building', 'Facility', names, p.identifier)}
          {bar({ off: 'Cutaway', on: 'Roof on' }, state.roof, 'roof=')}
          {weather}
          {pair('Access', closed ? 'Closed' : p.access, 'Group limit', p.capacity)}
        </>,
      )
      const k = list.indexOf(p)
      rail = nextPair(k + 1 + ' / ' + list.length)
      if (p.legacyKey === 'B01') {
        s.building()
        s.label([0, 0, 34], 'Central tree')
        sections.push(
          <div className="co-links">
            <ViewLink view="building-review">Open Tree Building review ↗</ViewLink>
          </div>,
        )
      } else {
        unit = placeModel(p.identifier, {
          roof,
          wet: wet(),
          vent: session.snapshot().devices['D01.vents'],
        })
        const node = new T.Group()
        node.rotation.x = -Math.PI / 2
        node.add(unit.root)
        s.showExternal(node)
        if (p.legacyKey === 'D01') {
          context()
          const r = domeRunoff(60)
          sections.push(
            rows({
              'Solar modules': r.modules,
              'Runoff · 60 mm': num(r.runoff, 0) + ' m³',
              'Tree Building sector': num(r.connected, 1) + ' m³',
              Unassigned: num(r.unassigned, 1) + ' m³',
            }),
          )
          s.label([0, 60, 1], 'G02 · North', blue)
          s.label([-14, 58, 0], 'Tree Building catchment')
          s.label([22, 35, 34], 'PV · ' + r.modules)
        } else if (p.legacyKey === 'B07') {
          sections.push(
            <div className="co-links">
              <ViewLink view="dome">Explore the immersive dome ↗</ViewLink>
            </div>,
          )
        } else if (p.legacyKey === 'B06') {
          s.line(forumRamp, closed ? amber : green)
          s.label([0, -44, -1.5], closed ? 'Bowl closed' : 'Stage', closed ? amber : blue)
          sections.push(
            rows({
              'Ramp run': '31.41 m arc',
              Drop: '1.50 m',
              Seats: '36',
              'Level bypass': 'P02',
            }),
          )
        } else if (p.legacyKey === 'B03') s.label([45, 0.2, 0], 'Staff transfer', amber)
        else if (p.legacyKey[0] === 'H') {
          s.label([at[0] - 4.6, at[1] + 2.6, at[2]], 'Room 1')
          s.label([at[0] + 4.6, at[1] + 2.6, at[2]], 'Room 2')
          sections.push(rows({ Village: '17 homes', 'Single beds': '34' }))
        } else if (p.legacyKey === 'B02') {
          s.label([-50, 2, 1], 'Acoustic screens', blue)
          s.label([-53, -5, 1], 'Services', amber, 39)
        } else if (p.legacyKey === 'A2') {
          s.label(aircraft.cargo.door, 'Cargo', amber)
          s.label(aircraft.passenger.door, 'Passenger')
        }
        if (!closed && ['B02', 'B03', 'B04', 'B05', 'B07', 'A1', 'B1'].includes(p.legacyKey))
          s.line([p.entry, p.center])
      }
      if (closed) {
        s.label(p.entry, 'Entry closed', amber, 43)
        sections.push(
          note(
            p.legacyKey === 'B06'
              ? 'Closed during rain. Keep to P02.'
              : 'Closed during rain. Move meetings to the Connect Lounge.',
            true,
          ),
        )
      } else if (p.legacyKey !== 'A2')
        s.label(p.entry, p.legacyKey === 'D01' ? 'G01 · South' : p.access + ' entry', green, 43)
      sections.push(
        <>
          {rows({
            Site: siteIdentity.name + ' · ' + siteIdentity.referenceCode,
            Zone: zone.name + ' · ' + zone.referenceCode,
            Footprint:
              p.size
                .slice(0, 2)
                .map((n) => num(n, 0))
                .join(' × ') + ' m',
            'Entry elevation': m(p.entry[2]),
          })}
          {eyebrow(p.levelIdentifiers.length === 1 ? 'Level' : 'Levels')}
          {p.levelIdentifiers.map((id) => {
            const level = levelIdentities[id]
            const rooms = spacesForLevel(id)
            return (
              <details className="co-spaces" key={id} data-level-identifier={id}>
                <summary>
                  {level.name} · {m(level.elevationM)}
                  <small>
                    {level.referenceCode} · {rooms.length} {rooms.length === 1 ? 'Space' : 'Spaces'}
                  </small>
                </summary>
                <ul>
                  {rooms.map((space) => {
                    const parts = subspacesForSpace(space.identifier)
                    return (
                      <li key={space.identifier} data-space-identifier={space.identifier}>
                        {space.name}
                        <small>{space.referenceCode}</small>
                        {space.spans.length > 1 && (
                          <small>
                            Spans {space.spans.map((k) => levelIdentities[k].name).join(', ')}
                          </small>
                        )}
                        {!!parts.length && (
                          <ul>
                            {parts.map((part) => (
                              <li key={part.identifier} data-subspace-identifier={part.identifier}>
                                {part.name}
                                <small>{part.referenceCode}</small>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </details>
            )
          })}
          {note(p.brief)}
          {note(
            'Design limits are scenario inputs. Circulation and services require further review.',
          )}
        </>,
      )
      filename = p.phase + '-Places'
    } else if (mode === 'resources') {
      if (!cache.has(state.case))
        cache.set(
          state.case,
          balance({
            visitors: state.case === 'quiet' ? 0 : 12,
            solarFactor: state.case === 'shade' ? 0.7 : 1,
            yieldFactor: state.case === 'shade' ? 0.65 : 1,
            backup: state.case !== 'outage',
            closed: state.case !== 'open',
          }),
        )
      const b = cache.get(state.case)!,
        j = +state.month,
        t = b.monthly[j] ?? b.total,
        ref = b.reference.monthly[j] ?? b.reference.total
      const raining = ref.rain / (ref.hours / 24) > 5
      title = 'P10.8 · ' + (months[j] ?? '2024')
      subtitle = 'Campus balance'
      sections.push(
        <>
          {opts(
            'case',
            'Scenario',
            {
              reference: '46 people · reference',
              quiet: 'Residents only',
              shade: 'Lower solar and crop yield',
              outage: 'Backup unavailable',
              open: 'Open catchment',
            },
            state.case,
          )}
          {opts(
            'month',
            'Period',
            { all: 'Annual', ...Object.fromEntries(months.map((n, i) => [i, n])) },
            state.month,
          )}
        </>,
      )
      rail = bar({ energy: 'Energy', water: 'Water', food: 'Food' }, state.system, 'system=')
      const vol = (v: number) => num(v, 0) + ' m³',
        kg = (v: number) => num(v, 0) + ' kg'
      at = [50, -5, 0]
      span = 480
      full(at, false, raining)
      if (state.system === 'energy') {
        sections.push(
          <>
            {pair('Campus load', mwh(t.load), 'Shortfall', mwh(t.import))}
            {rows({
              'Tree Building load': mwh(ref.load),
              'PV generation': mwh(t.pv),
              Backup: mwh(t.backup),
              'Critical gap': mwh(t.criticalGap),
              Peak: num(t.peak) + ' kW',
              'Battery · end': num(t.endStorage) + ' kWh',
              'At capacity': num(t.fullHours) + ' h',
            })}
            {note(
              'Backup assumes unlimited fuel at up to 35 kW. Shortfall has no supply assigned.',
              true,
            )}
          </>,
        )
        s.line(corridors['Power reserve'], amber)
        s.label(requireFacility('E1').center, requireFacility('E1').name)
        s.label(requireFacility('E2').center, requireFacility('E2').name, amber, 40)
        s.label([0, 0, 20], 'Tree Building · ' + mwh(ref.load), blue)
      } else if (state.system === 'water') {
        sections.push(
          <>
            {pair('Rain', num(ref.rain, 0) + ' mm', 'Domestic', vol(t.water))}
            {rows({
              'Growing beds': vol(t.irrigation),
              Wastewater: vol(t.grey),
              'Tree Building excess': vol(ref.excess),
              'Other D01 runoff': vol(t.unassigned),
            })}
            {note(
              'Concept corridors only. No credit for off-site discharge, infiltration or treatment.',
              true,
            )}
          </>,
        )
        s.line(corridors['Storm transfer'], blue, true)
        s.line(corridors['Water reserve'], green)
        s.label(requireFacility('W2').center, 'Stormwater storage', blue, 46)
        s.label(requireFacility('W1').center, 'Water treatment')
        s.label([-14, -22, 0], 'W01 / W02', blue)
      } else {
        sections.push(
          <>
            {pair('Annual crop', kg(b.crop), 'Annual imports', kg(b.foodImports))}
            {rows({
              People: b.people,
              'Cold reserve': num(b.coldDays) + ' days',
              'Farm load': mwh(t.farmKWh),
              'Farm water': vol(t.irrigation),
              'Solid waste': kg(t.solid),
              Organics: kg(t.organics),
            })}
            {note(
              'Crop mass is a planning proxy. Nutritional mix, storage temperatures and distribution remain open.',
            )}
          </>,
        )
        s.line(route('F1.inside', 'F3.inside', { role: 'service' })!.points)
        s.label(requireFacility('F1').center, 'Growing beds')
        s.label(requireFacility('F3').center, 'Cold store', blue, 42)
        s.label(requireFacility('W3').center, 'Recovery', amber)
      }
      filename = 'P10.8-' + state.case
      download = () => balanceCSV(b)
    } else {
      const hand = mode === 'handoff',
        custom = hand || state.itinerary === 'custom'
      const q = paths[state.itinerary]
      const who = custom ? role() : q[3],
        rev = state.direction === 'back' && !hand
      const [from, to] = custom ? [state.from, state.to] : rev ? [q[2], q[1]] : [q[1], q[2]]
      const optsRoute = {
        role: who,
        stepFree: state.access === 'roll',
        diameter: state.access === 'cart' ? 1.12 : state.access === 'roll' ? 0.9 : 0.64,
      }
      const r = session.travel(from, to, optsRoute)
      const pts = r?.points ?? [stops.get(from)!.at, stops.get(to)!.at]
      const pos = [0]
      for (let i = 1; i < pts.length; i++)
        pos.push(pos[i - 1] + Math.hypot(...pts[i].map((x, k) => x - pts[i - 1][k])))
      const d = ((pos.at(-1) ?? 0) * step) / 10,
        k = Math.max(
          1,
          pos.findIndex((v) => v >= d - 1e-8),
        )
      const a = pts[k - 1],
        b = pts[k] ?? a
      const marker = a.map(
        (v, i) => v + ((b[i] - v) * (d - pos[k - 1])) / ((pos[k] ?? 0) - pos[k - 1] || 1),
      ) as XYZ
      const lo = [0, 1].map((i) => Math.min(...pts.map((v) => v[i]))),
        hi = [0, 1].map((i) => Math.max(...pts.map((v) => v[i])))
      at = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 1]
      span = Math.max(49, Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) * 1.38)
      if (state.scope === 'site') {
        at = [0, 0, 0]
        span = 782
      }
      if (state.scope === 'close') {
        at = marker
        span = 48
      }
      id += from + to + state.scope + (state.scope === 'close' ? step : '')
      const active = full(at, false, wet(), span < 100)
      if (r && pts.length > 1) {
        s.line(pts, who === 'service' ? amber : green)
        s.ball(marker, Math.max(0.36, span * 0.007), blue)
        if (step > 0 && step < 10) s.label(marker, m(d), blue)
      }
      s.label(pts[0], stopLabel(from, true), blue, 40)
      s.label(pts.at(-1)!, stopLabel(to, true), r ? green : amber)
      title = hand ? 'P11.7 · Integration' : custom ? 'P10.9 · Route' : q[0]
      subtitle = stopLabel(from, true) + ' → ' + stopLabel(to, true)
      if (!hand)
        sections.push(
          opts(
            'itinerary',
            'Journey',
            Object.fromEntries(Object.entries(paths).map(([k, v]) => [k, v[0]])),
            state.itinerary,
          ),
        )
      if (custom)
        sections.push(
          <>
            {opts('role', 'Access', keys([...roles]), who)}
            <div className="co-pair">
              {opts('from', 'From', stopNames, from)}
              {opts('to', 'To', stopNames, to)}
            </div>
          </>,
        )
      else sections.push(bar({ out: 'Outbound', back: 'Return' }, state.direction, 'direction='))
      sections.push(
        <>
          {bar({ walk: 'Walk', roll: 'Step-free', cart: 'Cart' }, state.access, 'access=')}
          {weather}
          {pair(
            'Distance',
            r ? m(r.length) : 'Blocked',
            'Narrowest',
            r && r.width ? m(r.width) : '—',
          )}
        </>,
      )
      rail = bar({ site: 'Site', route: 'Route', close: 'Follow' }, state.scope, 'scope=')
      if (r) sections.push(nextPair(num(d, 0) + ' m / ' + num(r.length, 0) + ' m'))
      else
        sections.push(
          note(
            'No connected path for this access, weather, door or width. Try another destination.',
            true,
          ),
        )
      if (hand) {
        const snap = session.snapshot()
        const gate = c.doors.get('E01')!.state
        sections.push(
          <>
            {eyebrow('South entrance · E01 · ' + gate)}
            {bar({ open: 'Open', closed: 'Closed' }, gate.toLowerCase(), 'gate=')}
            {opts('command', 'Equipment', keys([...devices]), state.command)}
          </>,
        )
        sections.push(
          <div className="co-links">
            {button(
              'toggle',
              snap.devices[state.command as keyof typeof snap.devices] ? 'Switch off' : 'Switch on',
            )}
            {button('save', 'Save')}
            {button('restore', 'Restore')}
          </div>,
        )
        sections.push(
          <>
            <div className="co-links">
              {button('arrive', 'Arrive')}
              {button('depart', 'Depart')}
            </div>
            {note(event)}
            {note(
              'Service access operates equipment and cargo. Other roles test a party of 12. Save and restore include the Tree Building, controls and transfers.',
            )}
          </>,
        )
        const cost = active.cost()
        sections.push(
          rows({
            Locations: stops.size,
            'Walk strips': surfaces.length,
            'Site meshes': cost.meshes,
            'Tree Building scene': sceneCost(c.root).meshes + ' meshes',
            'Site buffers': num(cost.bufferBytes / 1048576) + ' MiB',
          }),
        )
        filename = 'P11.1-Locations'
        download = () =>
          csv([
            [
              'id',
              'kind',
              'access',
              'east',
              'north',
              'up',
              'facilityIdentifier',
              'referenceCode',
              'siteIdentifier',
              'siteReferenceCode',
              'zoneIdentifier',
              'zoneReferenceCode',
              'levelIdentifier',
              'levelReferenceCode',
              'spaceIdentifier',
              'spaceReferenceCode',
              'subspaceIdentifier',
              'subspaceReferenceCode',
            ],
            ...[...stops.values()].map((v) => [
              v.id,
              v.kind,
              v.access,
              ...v.at,
              v.facilityIdentifier ?? '',
              v.facilityIdentifier ? facilities[v.facilityIdentifier].referenceCode : '',
              v.siteIdentifier,
              siteIdentity.referenceCode,
              v.zoneIdentifier ?? '',
              v.zoneIdentifier ? zoneIdentities[v.zoneIdentifier].referenceCode : '',
              v.levelIdentifier ?? '',
              v.levelIdentifier ? levelIdentities[v.levelIdentifier].referenceCode : '',
              v.spaceIdentifier ?? '',
              v.spaceIdentifier ? spaceIdentities[v.spaceIdentifier].referenceCode : '',
              v.subspaceIdentifier ?? '',
              v.subspaceIdentifier ? subspaceIdentities[v.subspaceIdentifier].referenceCode : '',
            ]),
          ])
      } else {
        sections.push(note(r?.paths.join(' › ') ?? who))
        if (state.itinerary === 'freight') {
          const l = laneCheck()
          sections.push(
            <>
              {rows({
                Cart: '1.12 × 2.40 m',
                'Each side': m(l.shoulder),
                'Lane separation': m(l.separation),
                'Turn diameter': m(l.turningDiameter),
              })}
              {note(
                'Straight final 60 m. Verify actual turns and emergency access with vehicle geometry.',
              )}
            </>,
          )
        }
        if (state.itinerary === 'sample' || state.itinerary === 'field')
          sections.push(
            note(
              'Use L00 for the demonstration during severe weather. Schedule sample transfer separately.',
            ),
          )
        if (state.scope === 'site') {
          const grades = active.grades()
          sections.push(
            <>
              {rows({
                Site: '30 ha',
                'Grade samples': grades.length,
                'Min deck to ground': m(Math.min(...grades.map((q) => q.min))),
              })}
              {note('Illustrative levels only. Survey and seasonal high water remain open.')}
            </>,
          )
        }
        filename = 'P10.9-' + from + '-' + to
        download = () =>
          csv([
            ['from', 'to', 'role', 'route', 'east', 'north', 'up', 'distance_m'],
            ...(r
              ? pts.map((p, i) => [
                  from,
                  to,
                  who,
                  i ? surfaces[r.indices[i - 1]].id : 'Start',
                  ...p,
                  pos[i],
                ])
              : [[from, to, who, 'Blocked']]),
          ])
      }
    }
    s.present(id, at, span)
    return { title, subtitle, panel: Children.toArray(sections), rail, filename, download }
  }
  return {
    input,
    cmd,
    render,
    dispose() {
      undo()
      session.dispose()
      unit?.dispose()
      site?.dispose()
    },
  }
}
