import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectComplete } from '../src/lib/complete-pagination.ts'

const byId = row => row.id
const noError = (data, count) => ({ data, count, error: null })
const rowsOf = count => Array.from({ length: count }, (_, index) => ({
  id: index + 1,
  date: index % 2 ? '2026-03-31' : '2026-04-01',
  factory: index % 3 ? 'A' : 'B',
  qty: index % 10 + 1,
}))

for (const limit of [37, 100, 250, 500, 1000]) {
  test(`retrieves exact authorized totals at a server cap of ${limit}`, async () => {
    for (const size of new Set([0, 1, limit - 1, limit, limit + 1, 1105, 3600, 12001])) {
      const matching = rowsOf(Math.ceil(size * 1.5)).filter(row => row.factory === 'A').slice(0, size)
      assert.equal(matching.length, size)
      const ordered = [...matching].sort((left, right) => left.date.localeCompare(right.date) || left.id - right.id)
      const requested = []
      const result = await collectComplete((from, to) => {
        requested.push(from)
        assert.equal(to - from + 1, 1000)
        return Promise.resolve(noError(ordered.slice(from, from + limit), ordered.length))
      }, byId)
      assert.deepEqual(result, ordered)
      assert.equal(result.reduce((total, row) => total + row.qty, 0), matching.reduce((total, row) => total + row.qty, 0))
      assert.equal(requested.length, Math.max(1, Math.ceil(size / limit)))
      assert.ok(requested.every((offset, index) => offset === index * limit))
    }
  })
}

test('fails closed when an API error arrives after successful pages', async () => {
  const failure = new Error('Network disconnected')
  let calls = 0
  await assert.rejects(collectComplete(async from => {
    calls++
    return from === 0 ? noError(rowsOf(1), 3) : { data: null, count: null, error: failure }
  }, byId), { cause: failure })
  assert.equal(calls, 2)
})

test('rejects unexpected empty pages, missing counts and mismatched totals', async () => {
  await assert.rejects(collectComplete(async from => noError(from ? [] : rowsOf(1), 2), byId), /empty page/)
  await assert.rejects(collectComplete(async () => noError(rowsOf(1), null), byId), /did not confirm/)
  await assert.rejects(collectComplete(async () => noError(rowsOf(2), 1), byId), /changed/)
  await assert.rejects(collectComplete(async () => noError([{ qty: 1 }], 1), byId), /stable identifier/)
})

test('detects inserts and deletes that change the matching count mid-read', async () => {
  for (const changedCount of [2, 4]) {
    await assert.rejects(collectComplete(async from => from
      ? noError([{ id: 2 }], changedCount) : noError([{ id: 1 }], 3), byId), /changed/)
  }
})

test('detects a reordered row crossing pages despite a matching count', async () => {
  await assert.rejects(collectComplete(async () => noError([{ id: 1 }], 2), byId), /duplicate record/)
})

test('discards a page interrupted by a scope change and completes the new scope', async () => {
  const oldScope = new AbortController()
  const old = collectComplete(async from => {
    if (!from) return noError([{ id: 1 }], 2)
    oldScope.abort()
    return noError([{ id: 2 }], 2)
  }, byId, oldScope.signal)
  await assert.rejects(old, { name: 'AbortError' })
  assert.deepEqual(await collectComplete(async () => noError([{ id: 7 }], 1), byId), [{ id: 7 }])
})
