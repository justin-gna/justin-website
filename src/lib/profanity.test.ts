import assert from 'node:assert/strict'
import { test } from 'node:test'
import { containsBlockedWord, maskProfanity } from './profanity.ts'

test('maskProfanity stars out whole listed words and keeps everything else', () => {
  assert.equal(maskProfanity('what the fuck is this'), 'what the **** is this')
  assert.equal(maskProfanity('Shit!\n(BITCH) shit'), '****!\n(*****) ****')
  const clean = "a class in Scunthorpe, let's go, damn"
  assert.equal(maskProfanity(clean), clean)
})

test('blocked words match inside words, through punctuation, case and spelled-out letters', () => {
  for (const text of ['foo', 'FOOS', 'xfoox', 'f-o.o!', 'say f o o now', 'a\nfoo']) {
    assert.equal(containsBlockedWord(text, 'bar, foo'), true, text)
  }
  assert.equal(containsBlockedWord('some Bad   phrase!', 'bad phrase'), true)
})

test('blocked words do not match across separate words', () => {
  assert.equal(containsBlockedWord('did it go ok', 'gook'), false)
  assert.equal(containsBlockedWord('if a girl', 'fag'), false)
})

test('the list can use commas or lines, and an empty list blocks nothing', () => {
  assert.equal(containsBlockedWord('bar', 'foo\nbar\n'), true)
  for (const list of [undefined, '', '!!!, ,\n']) assert.equal(containsBlockedWord('hello', list), false)
})
