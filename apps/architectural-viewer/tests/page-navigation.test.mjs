import { test } from 'node:test'
import assert from 'node:assert/strict'
import { siteIdentity, spatialIdentities } from '@aesircodeworks/eco-campus/core'
import { pageRegister, rankOf } from '../src/pages/register.ts'
import { decodePageAddress } from '../src/pages/address.ts'
import {
  ancestors,
  childPages,
  childRank,
  groupStart,
  pageURL,
  returningChild,
  searchPages,
} from '../src/pages/navigation.ts'

test('the sheet and every strip width reach all Pages through immediate children', () => {
  const visited = new Set()
  let leaves = 0
  function visit(entity, path) {
    assert.ok(!visited.has(entity.identifier))
    visited.add(entity.identifier)
    assert.deepEqual(ancestors(entity), path)
    assert.deepEqual(decodePageAddress(pageURL(entity)), {
      version: 1,
      entityIdentifier: entity.identifier,
    })
    for (const [i, ancestor] of path.entries()) {
      assert.equal(returningChild(ancestor, entity), entity.spatialAddress[i + 1])
      assert.equal(returningChild(entity, ancestor), undefined)
    }
    const items = childPages(entity)
    if (!items.length) {
      leaves++
      assert.ok(['Space', 'Subspace'].includes(rankOf(entity)))
      return
    }
    assert.ok(items.every((child) => rankOf(child) === rankOf(items[0])))
    for (const columns of [3, 4, 5]) {
      const groups = []
      for (const [i, child] of items.entries()) {
        const start = groupStart(i, columns)
        if (start === i) groups.push(...items.slice(start, start + columns))
        assert.ok(items.slice(start, start + columns).includes(child))
      }
      assert.deepEqual(groups, items)
    }
    for (const item of items) visit(item, [...path, entity])
  }
  visit(spatialIdentities[siteIdentity.identifier], [])
  assert.deepEqual(visited, new Set(pageRegister.pages.map((page) => page.entityIdentifier)))
  assert.equal(visited.size, 388)
  assert.equal(leaves, 267)
  assert.equal(childRank(childPages(siteIdentity)[0]), 'Zones')
  assert.equal(childRank(childPages(childPages(siteIdentity)[0])[0]), 'Facilities')
})

test('Page search preserves all identities and ranks exact matches first', () => {
  assert.deepEqual(searchPages(' '), childPages(siteIdentity))
  const all = searchPages('ECO')
  for (const { entityIdentifier } of pageRegister.pages) {
    const item = all.find((entry) => entry.identifier === entityIdentifier)
    assert.ok(item)
    assert.equal(searchPages(item.referenceCode.toLowerCase().replaceAll('-', ' '))[0], item)
    assert.ok(searchPages(item.name).includes(item))
  }
  assert.equal(searchPages('community cafe')[0].name, 'Community café')
  assert.equal(searchPages('paired home').length, 17)
  assert.equal(new Set(searchPages('paired home').map((item) => item.referenceCode)).size, 17)
  assert.deepEqual(searchPages('ECO-ZON-999999'), [])
  assert.deepEqual(searchPages('---'), [])
})
