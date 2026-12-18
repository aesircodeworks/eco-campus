import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCampus, requireSpaceIdentity } from '../src/index.js'
import { shafts } from '../src/systems/plumbing/shafts.js'

const campus = createCampus({ people: false }, { safetyStudy: true })
after(() => campus.dispose())
const locate = (x: number, y: number, z: number) => campus.spatial.locate({ x, y, z })
const space = (n: number) =>
  requireSpaceIdentity('ECO-SPC-' + String(n).padStart(6, '0')).identifier

test('Root protection ends at the inner gravel edge and the service shafts end at the caps', () => {
  const soil = campus.root.getObjectByName('Tree Root Protection')! as T.Mesh
  assert.equal(locate(0, 0, 0).subspaceIdentifier, soil.userData.subspaceIdentifier)
  assert.equal(locate(0, 0, 5).subspaceIdentifier, undefined)
  const positions = soil.geometry.attributes.position
  for (let j = positions.count - 160; j < positions.count; j++) {
    const x = positions.getX(j),
      y = positions.getY(j)
    assert.equal(
      locate(x * 0.999, y * 0.999, 0).subspaceIdentifier,
      soil.userData.subspaceIdentifier,
    )
    const gravel = locate(x * 1.001, y * 1.001, 0)
    assert.equal(gravel.spaceIdentifier, space(13))
    assert.equal(gravel.subspaceIdentifier, undefined)
  }
  campus.root.updateMatrixWorld(true)
  for (const s of shafts) {
    const head = campus.levels[4].getObjectByName(s.name + ' Service Shaft')!
    const top = new T.Box3().setFromObject(head).max.y
    assert.ok(Math.abs(top - 21.56) < 1e-5)
    for (const z of [0, 2.5, 5, 10, 15, 20, 21.47, 21.49, top]) {
      const [w, d] = z > 21.48 ? [1.39, 0.45] : [1.36, 0.42]
      for (const sign of [-1, 1])
        for (const delta of [-0.005, 0, 0.005]) {
          for (const p of [s.at(sign * (w / 2 + delta), 0), s.at(0, sign * (d / 2 + delta))])
            assert.equal(
              locate(...p, z).spaceIdentifier === head.userData.spaceIdentifier,
              delta <= 0,
            )
        }
    }
    assert.notEqual(locate(s.x, s.y, top + 0.005).spaceIdentifier, head.userData.spaceIdentifier)
  }
})
