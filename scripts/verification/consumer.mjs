// The installed copy must work without workspace symlinks, source aliases, or viewer dependencies.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
  readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const run = (command, args, cwd = dir) => execFileSync(command, args, { cwd, stdio: 'inherit' })
const versions = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages
const version = (key) => versions['node_modules/' + key].version
const pkg = JSON.parse(readFileSync('packages/eco-campus/package.json', 'utf8'))
const imports = Object.keys(pkg.exports).map((key) => pkg.name + key.slice(1))

// Compare the tarball itself against source paths so stale build output cannot ship.
function checkFiles(tarball) {
  const expected = [
    'package.json',
    'README.md',
    'LICENSE',
    'dist/assets/geometry/EC-P01-Geometry.json',
    'dist/assets/geometry/EC-MP-X01.json',
    'dist/assets/identity/facilities.json',
    'dist/assets/identity/site-zones.json',
    'dist/assets/identity/levels.json',
    'dist/assets/identity/spaces.json',
    'dist/assets/identity/subspaces.json',
    'dist/assets/identity/spatial-identity.schema.json',
  ]
  const schemas = readdirSync('packages/eco-campus/assets/navigation').filter((name) =>
    name.endsWith('.schema.json'),
  )
  assert.equal(schemas.length, 17)
  for (const name of schemas) expected.push('dist/assets/navigation/' + name)
  const viewFiles = readdirSync('packages/eco-campus/assets/view').filter((name) =>
    name.endsWith('.schema.json'),
  )
  assert.equal(viewFiles.length, 5)
  for (const name of viewFiles) expected.push('dist/assets/view/' + name)
  for (const path of readdirSync('packages/eco-campus/src', { recursive: true })) {
    if (!path.endsWith('.ts')) continue
    const stem = path.replaceAll('\\', '/').slice(0, -3)
    expected.push('dist/src/' + stem + '.js', 'dist/src/' + stem + '.d.ts')
  }
  const listing = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' })
  const files = listing
    .trimEnd()
    .split(/\r?\n/)
    .map((path) => path.replace(/^package\//, ''))
  assert.deepEqual(files.sort(), expected.sort(), 'Unexpected npm archive contents')
  console.log('Verified ' + files.length + ' files in ' + pkg.name + '@' + pkg.version)
}

function stage(tarball, archive) {
  const target = 'release/npm'
  const bytes = readFileSync(tarball)
  const sha = createHash('sha256').update(bytes).digest('hex')
  mkdirSync(target, { recursive: true })
  writeFileSync(join(target, archive), bytes)
  writeFileSync(join(target, 'SHA256SUMS'), sha + '  ' + archive + '\n')
  console.log('Staged ' + join(target, archive) + ' (' + bytes.length + ' bytes)\nSHA-256 ' + sha)
}

const dir = mkdtempSync(join(tmpdir(), 'eco-campus-consumer-'))
try {
  run(
    npm,
    ['pack', '-w', 'packages/eco-campus', '--pack-destination', dir, '--silent'],
    process.cwd(),
  )
  const archive = readdirSync(dir).find((x) => x.endsWith('.tgz'))
  assert.equal(archive, pkg.name.slice(1).replace('/', '-') + '-' + pkg.version + '.tgz')
  const tarball = join(dir, archive)
  checkFiles(tarball)
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: {
        '@aesircodeworks/eco-campus': 'file:./' + archive,
        three: version('three'),
        '@types/three': version('@types/three'),
      },
    }),
  )
  run(npm, ['install', '--ignore-scripts', '--prefer-offline', '--no-fund', '--no-audit'])
  const installed = join(dir, 'node_modules', pkg.name)
  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'))
  assert.equal(manifest.license, 'MIT')
  assert.equal(manifest.publishConfig.access, 'public')
  assert.ok(!manifest.private)
  assert.deepEqual(
    readFileSync(join(installed, 'LICENSE')),
    readFileSync('packages/eco-campus/LICENSE'),
  )
  writeFileSync(
    join(dir, 'check.ts'),
    `
    ${imports.map((name) => 'import ' + JSON.stringify(name)).join('\n')}
    import { createCampus, type Campus, type RenderOptions, type FocusOptions } from '@aesircodeworks/eco-campus'
    import { stormRun, stormCSV } from '@aesircodeworks/eco-campus/systems/stormwater'
    import { electricalDay } from '@aesircodeworks/eco-campus/systems/electrical'
    import { reviewSafety } from '@aesircodeworks/eco-campus/safety'
    import { createTerrainSite, terrainJourneys, walkNetwork } from '@aesircodeworks/eco-campus/terrain'
    import { createExpansion, expansionPlan, journeys } from '@aesircodeworks/eco-campus/expansion'
    import { plates } from '@aesircodeworks/eco-campus/core'
    import { world } from '@aesircodeworks/eco-campus/three'
    import { normalLayers, spacesForLevel, subspacesForSpace, resolveSubspaceIdentity, levelIdentities, requireLevelIdentity, levelsForFacility, spatialIdentities, siteIdentity, requireZoneIdentity, resolveSpatialIdentity } from '@aesircodeworks/eco-campus/spatial'
    import { Scene } from 'three'
    const options: RenderOptions = { distantMassing: true }
    const focus: FocusOptions = { detailDistance: 0 }
    const campus: Campus = createCampus({}, options)
    const design = createCampus({}, { safetyStudy: true })
    import {facilities, resolveFacility, destinationSession, destinationSite, alignDoor, stops, surfaces, placeModel} from '@aesircodeworks/eco-campus/destination'
    import {coordinate as geometryOnly} from '@aesircodeworks/eco-campus/coordination/geometry'
    import {coordinate, observation} from '@aesircodeworks/eco-campus/coordination'
    import { viewSchemaSet, viewSchemas } from '@aesircodeworks/eco-campus/view/schemas'
    import { cameraProjection, viewDistanceToleranceM } from '@aesircodeworks/eco-campus/view'
    if(viewDistanceToleranceM!==1e-6 || !viewSchemas.every(s=>s.$id.endsWith(':1')) || viewSchemas.length!==5 || viewSchemaSet.length!==23 || cameraProjection('section')!=='orthographic')
      throw Error('Incomplete View contract')
    import { navigationSchemas, spatialIdentitySchema } from '@aesircodeworks/eco-campus/navigation/schemas'
    import { getNavigationRegister, resolveNavigationEndpoint } from '@aesircodeworks/eco-campus/destination'
    const dest = destinationSession(design)
    const [outside,inside] = getNavigationRegister().value.graphs
    if(navigationSchemas.length!==17 || !spatialIdentitySchema.$id || outside.points.length!==97 ||
       inside.points.length!==70 || inside.connections.length!==34)throw Error('Incomplete navigation register')
    const gate=resolveNavigationEndpoint(inside.context,'E01')
    const arrivals=resolveNavigationEndpoint(inside.context,'L00')
    const apron=resolveNavigationEndpoint(outside.context,'A2')
    if(!gate || !arrivals || apron?.kind!=='point' || apron.reference.role!=='transfer')
      throw Error('Missing navigation bindings')
    const dome = resolveFacility('ECO-FAC-000007')
    if(Object.keys(facilities).length!==41 || !dome || dome!==facilities[dome.identifier] || dome!==resolveFacility('B07'))throw Error('Facility identity mismatch')
    const central = requireZoneIdentity('ECO-ZON-000001')
    if(Object.keys(spatialIdentities).length!==388 || central.legacyKey!=='C' ||
      dome.zoneIdentifier!==central.identifier || resolveSpatialIdentity(dome.identifier)?.spatialAddress.join('/')!==[siteIdentity.identifier,central.identifier,dome.identifier].join('/'))throw Error('Incomplete spatial address')
    const roof = requireLevelIdentity('ECO-LVL-000005')
    if(Object.keys(levelIdentities).length!==46 || roof.legacyKey!=='RF' || roof.spatialAddress.length!==4 ||
       levelsForFacility(dome.identifier).length!==1 || levelsForFacility('B06').length!==2 ||
       resolveSpatialIdentity(roof.identifier)?.referenceCode!==roof.referenceCode)throw Error('Invalid Level allocation')
    const plants=spacesForLevel(roof.identifier).flatMap(s=>subspacesForSpace(s.identifier))
    if(plants.length!==16||plants.some(p=>resolveSubspaceIdentity(p.referenceCode)?.identifier!==p.identifier||resolveSpatialIdentity(p.identifier)?.spatialAddress.length!==6))throw Error('Incomplete roof subdivisions')
    const events:string[]=[]
    dest.on(e=>events.push(e.action))
    design.events.on('door:opened', e=>events.push(e.entityId))
    if(!design.interact('E01','open'))throw Error('Door command failed')
    design.update(2)
    if(dest.interior(gate,arrivals)?.[0]!=='E01' || !dest.travel(apron.reference,'A1',{role:'hosted'}))
      throw Error('Typed route failed')
    design.configure({auto:false})
    if(design.controls().auto || !design.interact('lift:L00','call'))throw Error('Core command failed')
    design.update(2)
    if(geometryOnly!==coordinate || !dest.travel('A1','B06'))throw Error('Missing dry route or geometry API')
    dest.weather(true)
    if(dest.travel('A1','B06') || dest.reserve('guest','B06','visitor') || !dest.travel('A1','E01'))throw Error('Rain closure failed')
    dest.weather(false)
    if(!dest.travel('A1','E01') || dest.travel('A1','H01') || dest.interior('E01','RF',true))throw Error('Navigation boundary failed')
    if(!dest.transfer('arrive','group','passenger','remote',12) || !dest.reserve('group','B02','visitor',12) || dest.reserve('other','B02','visitor'))throw Error('Admission failed')
    if(!dest.control('W1.treatment',false,'service') || dest.control('E2.backup',false,'visitor'))throw Error('Access failed')
    const saved=dest.snapshot()
    if(!dest.release('group') || !dest.transfer('depart','group','passenger','remote',12))throw Error('Departure failed')
    if(!dest.transfer('arrive','load','cargo','base') || !dest.transfer('depart','load','cargo','base'))throw Error('Cargo transfer failed')
    if(alignDoor('cargo',[0,0,0],0).origin[0]!==24)throw Error('Cargo pose failed')
    dest.restore(JSON.parse(JSON.stringify(saved)))
    if(!events.includes('E01')||!events.includes('restore')||dest.snapshot().reservations[0].count!==12)throw Error('Snapshot failed')
    if(stops.size<90||!surfaces.length||coordinate(design).runs.length!==243||!Number.isFinite(observation(0).temperature))throw Error('Source registration failed')
    const destinationLayer = destinationSite()
    destinationLayer.focus()
    const home=placeModel('H01',{roof:false})
    if(!home.cost().meshes||!destinationLayer.cost().instances)throw Error('Scene failed')
    home.dispose()
    destinationLayer.dispose()
    dest.dispose()
    const storm = stormRun()
    if (storm.last.uncontained.toFixed(2) !== '67.62' || !stormCSV(storm).includes('stress,')) throw Error('Invalid P03.14 water ledger')
    const day = electricalDay(undefined, { mode: 'outage' })
    if (day.frames.length !== 144 || day.frames[0].power.grid || !day.essentialKW) throw Error('Invalid P03.13 electrical supply')
    const safety = reviewSafety(design)
    if (!safety.westExit(safety.levels[4].zones[0].zone)?.distance) throw Error('No roof descent')
    design.dispose()
    if (safety.levels.length !== 5 || safety.levels[4].board || safety.flights.length !== 4) throw Error('Invalid P03.12 study')
    const changed: boolean = campus.rendering.focus(campus.spawns.get('south-entrance')!.position, focus)
    if (!changed || !campus.rendering.reset()) throw Error('Visibility signal failed')
    const scene = new Scene()
    const site = createExpansion()
    scene.add(campus.root, site.root)
    const study = createTerrainSite()
    if (study.footprints.size !== 33 || walkNetwork.length < 100 || terrainJourneys.field.length !== 73) throw Error('MP-X02 unavailable')
    study.dispose()
    if (site.footprints.size !== 33 || expansionPlan.issue !== 'MP-X01' || journeys.freight.length !== 778) throw Error('MP-X01 unavailable')
    site.dispose()
    if (campus.root.parent !== scene) throw Error('Scene attachment failed')
    const position = world(0,0,plates[0].z)
    const feet = {x:0.0576,y:-22,z:position.y}
    campus.doors.get('E01')!.open()
    campus.update(1)
    campus.layout.advance(feet,0,3,normalLayers)
    if (feet.y <= -20) throw Error('Entry failed')
    campus.elevator.call('L00')
    campus.update(2)
    campus.elevator.go('L03')
    campus.update(12)
    if (campus.elevator.floor !== 'L03' || campus.elevator.go('RF')) throw Error('Lift failed')
    campus.dispose()
    if (scene.children.length) throw Error('Scene cleanup failed')
  `,
  )
  run(process.execPath, [
    resolve('node_modules/typescript/bin/tsc'),
    '--module',
    'NodeNext',
    '--target',
    'ES2022',
    '--strict',
    '--noUncheckedSideEffectImports',
    'check.ts',
  ])
  run(process.execPath, ['check.js'])
  for (const example of ['interactions', 'environmental-systems', 'navigation']) {
    copyFileSync('examples/' + example + '/index.mjs', join(dir, 'example.mjs'))
    run(process.execPath, ['example.mjs'])
  }
  console.log(
    'Installed tarball passed strict typing and runtime checks for ' +
      imports.length +
      ' entry points.',
  )
  if (process.argv.includes('--stage')) stage(tarball, archive)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
