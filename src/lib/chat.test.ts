import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import {
  BODY_MAX,
  HOURLY_LIMIT,
  INSERT_SQL,
  NAME_MAX,
  NEWER_SQL,
  LATEST_SQL,
  ipBlock,
  nameColor,
  parseAfter,
  parseMessage,
} from './chat.ts'

test('parseMessage trims and accepts valid input', () => {
  assert.deepEqual(parseMessage({ name: '  justin  g ', body: ' hi\nthere ' }), {
    ok: true,
    name: 'justin g',
    body: 'hi\nthere',
  })
  assert.equal(parseMessage({ name: 'a'.repeat(NAME_MAX), body: 'b'.repeat(BODY_MAX) }).ok, true)
})

test('parseMessage rejects bad input', () => {
  const bad = [
    null,
    'text',
    [],
    {},
    { name: 'a' },
    { name: 1, body: 'hi' },
    { name: ' ', body: 'hi' },
    { name: 'a', body: ' \n ' },
    { name: '\u200b', body: 'hi' },
    { name: 'a', body: '\u200b' },
    { name: 'a'.repeat(NAME_MAX + 1), body: 'hi' },
    { name: 'a', body: 'b'.repeat(BODY_MAX + 1) },
  ]
  for (const input of bad) assert.equal(parseMessage(input).ok, false, JSON.stringify(input))
})

test('parseAfter only accepts positive integers', () => {
  assert.equal(parseAfter('12'), 12)
  for (const v of [null, '', '0', '-1', '1.5', 'abc', '1 OR 1=1', '9'.repeat(30)]) {
    assert.equal(parseAfter(v), null)
  }
})

test('ipBlock keeps IPv4 whole and groups IPv6 by /64', () => {
  assert.equal(ipBlock('203.0.113.7'), '203.0.113.7')
  assert.equal(ipBlock('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2')
  assert.equal(ipBlock('2001:0DB8:1:2::9'), '2001:db8:1:2')
  assert.equal(ipBlock('2001:db8::1'), '2001:db8:0:0')
  assert.notEqual(ipBlock('2001:db8:1:3::9'), ipBlock('2001:db8:1:2::9'))
})

test('nameColor is stable per author', () => {
  const id = '3f2b8c1e-0000-4000-8000-000000000000'
  assert.match(nameColor(id), /^#[0-9a-f]{6}$/)
  assert.equal(nameColor(id), nameColor(id))
})

function freshDb() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../../migrations/0001_messages.sql', import.meta.url), 'utf8'))
  const post = (ip: string, at: number, body = 'hi') =>
    db.prepare(INSERT_SQL).get('author', 'name', body, ip, at) !== undefined
  return { db, post }
}

test('rate limit: 5 second cooldown, per IP', () => {
  const { post } = freshDb()
  const t = 1_800_000_000_000
  assert.equal(post('a', t), true)
  assert.equal(post('a', t + 4_999), false)
  assert.equal(post('b', t + 1), true)
  assert.equal(post('a', t + 5_000), true)
})

test('rate limit: hourly cap, which frees up as messages age out', () => {
  const { post } = freshDb()
  const t = 1_800_000_000_000
  for (let i = 0; i < HOURLY_LIMIT; i++) assert.equal(post('a', t + i * 10_000), true)
  assert.equal(post('a', t + HOURLY_LIMIT * 10_000), false)
  assert.equal(post('a', t + 3_600_000), true)
})

test('queries: latest 50, newer-than in order, stored length', () => {
  const { db, post } = freshDb()
  for (let i = 1; i <= 60; i++) post(`ip${i}`, i, 'x'.repeat(i))
  const latest = db.prepare(LATEST_SQL).all()
  assert.equal(latest.length, 50)
  assert.equal(latest[0]!.id, 11)
  assert.equal(latest[49]!.id, 60)
  assert.deepEqual(db.prepare(NEWER_SQL).all(58).map((r) => r.id), [59, 60])
  assert.equal(db.prepare('SELECT length FROM messages WHERE id = 7').get()!.length, 7)
})
