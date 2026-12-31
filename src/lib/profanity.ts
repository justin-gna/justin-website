import LeoProfanity from 'leo-profanity'

// --- Masking: leo-profanity's words are starred out, and the message still posts ---

// Our own pattern because the package only splits on spaces, dots and commas,
// so its clean() misses "word!".
const LISTED_WORD = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${LeoProfanity.list()
    .map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'))
    .join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
)

export function maskProfanity(text: string): string {
  return text.replace(LISTED_WORD, (word) => '*'.repeat(word.length))
}

// --- Blocking: anything on the BLOCKED_WORDS secret rejects the whole message ---

// Lowercase, no punctuation inside words, single spaces between them, and
// spelled-out letters joined up: "F-o.o  b a r" becomes "foo bar".
function normalize(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
    .join(' ')
    .replace(/(?<=(?:^| )\S) (?=\S(?: |$))/g, '')
}

// `list` is separated by commas or new lines. Entries also match inside longer
// words, so keep very short ones out ("ass" would block "class").
export function containsBlockedWord(text: string, list: string | undefined): boolean {
  const target = normalize(text)
  return (list ?? '')
    .split(/[,\n]/)
    .map(normalize)
    .some((entry) => entry !== '' && target.includes(entry))
}
