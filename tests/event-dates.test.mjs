// Node 22+: node --experimental-strip-types --test tests/event-dates.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { eventHasEnded } = await import('../lib/event-dates.ts')

test('an event stays open through its night until 02:00 UTC the next day', () => {
  assert.equal(eventHasEnded('2026-12-19', null, new Date('2026-12-19T23:30:00Z')), false)
  assert.equal(eventHasEnded('2026-12-19', null, new Date('2026-12-20T01:59:00Z')), false)
  assert.equal(eventHasEnded('2026-12-19', null, new Date('2026-12-20T02:00:00Z')), true)
  assert.equal(eventHasEnded('2026-07-25', null, new Date('2026-11-27T12:00:00Z')), true)
})

test('multi-day events use their end date, and missing dates never close', () => {
  assert.equal(eventHasEnded('2026-12-01', '2026-12-03', new Date('2026-12-03T12:00:00Z')), false)
  assert.equal(eventHasEnded('2026-12-01', '2026-12-03', new Date('2026-12-04T02:00:00Z')), true)
  assert.equal(eventHasEnded(null, null), false)
})
