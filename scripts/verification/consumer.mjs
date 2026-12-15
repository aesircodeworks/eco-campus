// The installed copy must work without workspace symlinks, source aliases, or viewer dependencies.
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
  readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'eco-campus-consumer-'))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const run = (command, args, cwd = dir) => execFileSync(command, args, { cwd, stdio: 'inherit' })
const versions = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages
const version = (key) => versions['node_modules/' + key].version
try {
  run(
    npm,
    ['pack', '-w', 'packages/eco-campus', '--pack-destination', dir, '--silent'],
    process.cwd(),
  )
  const archive = readdirSync(dir).find((x) => x.endsWith('.tgz'))
  if (!archive) throw new Error('Missing package archive')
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
  writeFileSync(
    join(dir, 'check.ts'),
    `
    import { createCampus, type Campus } from '@aesircodeworks/eco-campus'
    import { plates } from '@aesircodeworks/eco-campus/core'
    import { world } from '@aesircodeworks/eco-campus/three'
    import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
    import { Scene } from 'three'
    const campus: Campus = createCampus()
    new Scene().add(campus.root)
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
  `,
  )
  run(process.execPath, [
    resolve('node_modules/typescript/bin/tsc'),
    '--module',
    'NodeNext',
    '--target',
    'ES2022',
    '--strict',
    'check.ts',
  ])
  run(process.execPath, ['check.js'])
  const pkg = JSON.parse(readFileSync('packages/eco-campus/package.json', 'utf8'))
  for (const key of Object.keys(pkg.exports)) {
    run(process.execPath, [
      '--input-type=module',
      '-e',
      'await import(' + JSON.stringify(pkg.name + key.slice(1)) + ')',
    ])
  }
  for (const example of ['interactions', 'environmental-systems']) {
    copyFileSync('examples/' + example + '/index.mjs', join(dir, 'example.mjs'))
    run(process.execPath, ['example.mjs'])
  }
  console.log('Installed tarball passed independent type, export and runtime checks.')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
