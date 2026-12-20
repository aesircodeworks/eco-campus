import { Download, RotateCcw } from 'lucide-react'
import {
  audienceLayouts,
  domeEquipment,
  domeScenes,
  domeSamples,
  rigLabels,
  rigSource,
  type AudienceLayout,
  type DomeScene,
  type DomeObserver,
} from '@aesircodeworks/eco-campus/destination'
import { button, opts, rows, m, eyebrow } from '../coordination/ui'

export type MediaSelection = {
  equipment: boolean
  layout: AudienceLayout
  person: string
  sample: number
  scene: DomeScene
}
export type Section = 'entry' | 'banks'
export const startMedia = (): MediaSelection => ({
  layout: 'accessible',
  person: 'E1',
  sample: 0,
  scene: 'presentation',
  equipment: false,
})
type Ray = DomeObserver['rays'][number]
const xyz = (at?: number[]) => at?.map((v) => v.toFixed(4)).join(' ')
const ids = (list: { id: string }[]) => list.map((p) => p.id).join(' · ')
const blockers = (r: Pick<Ray, 'hits'>) => r.hits.map((h) => h.part).join(' · ')
function risks(ray: Ray, scene: DomeScene) {
  const results = ray.glare
    .filter(
      (s) =>
        s.kind === 'marker' ||
        (s.kind === 'task' ? domeScenes[scene].task : domeScenes[scene].film),
    )
    .map((p) => ({ id: p.id }))
  if (scene === 'daylight' && ray.sunGlare) results.push({ id: 'Sunlight' })
  return results
}
const shadow = (r: Ray) =>
  !r.beams.length
    ? 'Outside beams'
    : r.beams.every((b) => b.hits.length)
      ? 'Full shadow'
      : r.beams.some((b) => b.hits.length)
        ? 'Partial shadow'
        : 'Clear'
function csv(data: unknown[][]) {
  return (
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent(
      data
        .map((r) => r.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
        .join('\r\n'),
    )
  )
}
export function mediaExports(all: DomeObserver[]) {
  const schedule = csv([
    [
      'ID',
      'Unit',
      'Centre XYZ m',
      'Radial tangential height m',
      'Mount angle deg from +X CCW',
      'Mount',
      'Feed',
      'Source XYZ m',
      'Aim XYZ m',
      'Half cone deg',
    ],
    ...domeEquipment.map((p) => [
      p.id,
      rigLabels[p.kind],
      xyz(p.at),
      xyz(p.size),
      (p.angle * 180) / Math.PI,
      p.mount,
      p.feed,
      p.aim && xyz(rigSource(p)),
      xyz(p.aim),
      p.halfAngle,
    ]),
  ])
  const details = (r: Pick<Ray, 'hits'>) =>
    r.hits.map((h) => h.part + ' @ ' + xyz(h.at)).join(' / ')
  const matrix = csv([
    [
      'Layout',
      'Observer',
      'Role',
      'Eye XYZ m',
      'Image',
      'Sample',
      'XYZ m',
      'Occluders @ XYZ m',
      'Beam status',
      'Beams and blockers @ XYZ m',
      'Foliage on sight or beam',
      'Daylight glare candidates',
      'Presentation glare candidates',
      'Cleaning glare candidates',
      'Power loss glare candidates',
      'Direct speakers',
      'Nearest direct m',
      'Floor bounce XYZ m (ideal)',
      'Extra m',
      'Nearest return',
      'Return m',
    ],
    ...all.flatMap((o) =>
      o.rays.map((r) => [
        o.layout,
        o.id,
        o.kind,
        xyz(o.eye),
        r.sample.surface,
        r.sample.name,
        xyz(r.sample.at),
        details(r),
        shadow(r),
        r.beams.map((b) => b.id + ' ' + (details(b) || 'clear')).join(' | '),
        [r, ...r.beams].some((p) => p.hits.some((h) => h.part === 'Foliage')),
        ids(risks(r, 'daylight')),
        ids(risks(r, 'presentation')),
        ids(risks(r, 'cleaning')),
        ids(risks(r, 'loss')),
        ids(o.speakers),
        o.sound?.direct,
        xyz(o.sound?.reflection),
        o.sound?.extra,
        o.fan.id,
        o.fan.distance,
      ]),
    ),
  ])
  return { schedule, matrix }
}

export function MediaPanel({
  selection,
  section,
  observer,
  all,
  files,
}: {
  selection: MediaSelection
  section?: Section
  observer: DomeObserver
  all: DomeObserver[]
  files: ReturnType<typeof mediaExports>
}) {
  const { layout, person, sample, scene } = selection
  const group = all.filter((o) => o.layout === layout)
  const ray = observer.rays[sample]
  const state = domeScenes[scene]
  const { speakers, sound, fan } = observer
  return (
    <div className="access-panel media-panel">
      <div className="access-step">
        <strong>Flying rivers · Study</strong>
        {button('closeMedia', '', undefined, 'Return to playback', RotateCcw)}
      </div>
      <div className="sp-gates" role="group" aria-label="Equipment plan and sections">
        {button('rigPlan', 'Equipment', selection.equipment)}
        {button('entrySection', 'E07 section', section === 'entry')}
        {button('bankSection', 'Banks section', section === 'banks')}
      </div>
      {selection.equipment && (
        <div className="access-key">
          <strong>Service plan · Six arms</strong>
          <span>
            J projector · S speaker · L work light · V air return · G backup marker. The dashed
            circles mark lift positions on the closed walk. Trace power and signal on the outer
            ring.
          </span>
          <span>Choose Plan to restore the sightlines.</span>
        </div>
      )}
      {opts(
        'avScene',
        'Light & sound',
        Object.fromEntries(Object.entries(domeScenes).map(([k, s]) => [k, s.name])),
        scene,
      )}
      {opts('avLayout', 'Layout', audienceLayouts, layout)}
      <div className="media-pair">
        {opts(
          'avPerson',
          'Observer',
          Object.fromEntries(
            group.map((p) => [p.id, p.id + ' · ' + (p.kind === 'device' ? 'Mobility' : p.kind)]),
          ),
          person,
        )}
        {opts(
          'avSample',
          'Image sample',
          Object.fromEntries(domeSamples.map((s, i) => [i, s.name])),
          String(sample),
        )}
      </div>
      <div aria-live="polite" className="access-key">
        <strong>
          {state.film
            ? (ray.hits.length ? 'Obstructed by ' + blockers(ray) : 'Clear sightline') +
              ' · ' +
              (shadow(ray) === 'Clear' ? 'Beams clear' : shadow(ray))
            : 'Projection off'}
        </strong>
        <span>{state.note}</span>
      </div>
      {rows({
        'Eye height': m(observer.eye[2]),
        'Glare candidates': ids(risks(ray, scene)) || 'None',
        'Direct speakers': state.sound ? speakers.length + ' of 6' : 'Off',
      })}
      {state.film && (
        <div>
          {eyebrow(ray.sample.surface + ' · ' + ray.sample.name)}
          {ray.beams.map((b) => (
            <p key={b.id}>
              {b.id} · {blockers(b) ? 'Blocked by ' + blockers(b) : 'Clear beam'}
            </p>
          ))}
        </div>
      )}
      <div className="media-legend">
        {state.film && (
          <>
            <span>Sightline</span>
            <span>Beam</span>
            <span>Blocked</span>
          </>
        )}
        {state.sound && <span>Sound</span>}
      </div>
      <details>
        <summary>Visibility matrix · {group.length} positions</summary>
        <p>
          Clear eye paths by surface at frame zero. The last column counts samples with a clear eye
          path and at least one clear beam.
        </p>
        <table>
          <thead>
            <tr>
              <th>Eye</th>
              <th>Shell / 4</th>
              <th>Floor / 5</th>
              <th>Lit / 9</th>
            </tr>
          </thead>
          <tbody>
            {group.map((p) => {
              const clear = p.rays.filter((r) => !r.hits.length)
              return (
                <tr key={p.id} aria-current={p.id === person}>
                  <th>{p.id}</th>
                  {(['shell', 'floor'] as const).map((s) => (
                    <td key={s}>{clear.filter((r) => r.sample.surface === s).length}</td>
                  ))}
                  <td>{clear.filter((r) => r.beams.some((b) => !b.hits.length)).length}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p>
          Keep essential content off the two bank samples under the hosts. Check the upper river
          with standing guests.
        </p>
      </details>
      <details>
        <summary>Sound & reflections</summary>
        <p>
          Presentation · {ids(speakers) || 'No clear speaker'}. Each 45° half-cone is tested to the
          eye as a listening proxy.
        </p>
        {sound && (
          <p>
            {speakers[0].id} is {m(sound.direct)} away. An ideal floor reflection adds{' '}
            {m(sound.extra)} before absorption or obstacles.
          </p>
        )}
        <p>
          Check shell focusing, speech clarity and noise from projector fans and return {fan.id} (
          {m(fan.distance)} away). Test absorbers on the collar below the image and above the
          planting.
        </p>
      </details>
      <details>
        <summary>Equipment · {domeEquipment.length} parts</summary>
        <p>
          Twin trays carry power and signal around the spring. At each service arm, draw projector
          heat toward the return. Isolate power, close the walk and service units from a lift. Use
          outreach over the beds.
        </p>
        <table>
          <thead>
            <tr>
              <th>Unit</th>
              <th>Qty</th>
              <th>Height</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(rigLabels).map(([key, name]) => {
              const entries = domeEquipment.filter((p) => p.kind === key)
              return (
                <tr key={key}>
                  <th>{name}</th>
                  <td>{entries.length}</td>
                  <td>{m(entries[0].at[2])}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </details>
      <details>
        <summary>How to read the study</summary>
        <p>
          Plan and sections overlay the selected paths in elevation or plan. The model is cut at the
          centre. Dashed sound shows the ideal first floor reflection. Use Inside for the actual
          observer view.
        </p>
        <p>
          Glare candidates are visible active sources within 30° of the sightline and inside the
          nominal light cone. Daylight uses the studio sun. Check seasonal sun and reflections
          separately. Shadow means one or more sampled beams are blocked.
        </p>
        <p>
          Verify brightness, glare and intelligibility by simulation. Mock up the blend, shadows,
          ventilation, reach and backup lighting before specifying equipment.
        </p>
      </details>
      <div>
        <a href={files.matrix} download="B07-visibility.csv">
          <Download size={16} />
          All {all.length} positions · CSV
        </a>
        <a href={files.schedule} download="B07-equipment.csv">
          <Download size={16} />
          Equipment schedule · CSV
        </a>
      </div>
    </div>
  )
}
