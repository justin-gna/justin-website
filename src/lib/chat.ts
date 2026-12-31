// Chat rules shared by the API route and the page. No runtime imports, so
// `npm test` can load it directly.

export const NAME_MAX = 32
export const BODY_MAX = 500
export const COOLDOWN_MS = 5_000
export const HOURLY_LIMIT = 20
const HOUR_MS = 3_600_000

export interface ChatMessage {
  id: number
  name: string
  body: string
  createdAt: number
  color: string
  mine: boolean
}

export type ChatResponse<T> = { success: true; data: T } | { success: false; error: string }

// --- Queries ---

const COLUMNS = 'id, author_id, name, body, created_at'

export const LATEST_SQL = `SELECT * FROM (
  SELECT ${COLUMNS} FROM messages ORDER BY id DESC LIMIT 50
) ORDER BY id`

export const NEWER_SQL = `SELECT ${COLUMNS} FROM messages WHERE id > ?1 ORDER BY id LIMIT 50`

// The rate limit lives inside the insert so simultaneous posts can't slip past
// a separate check. No row returned means the sender is over the limit.
// Params: author_id, name, body, ip_hash, created_at
export const INSERT_SQL = `INSERT INTO messages (author_id, name, body, ip_hash, created_at)
SELECT ?1, ?2, ?3, ?4, ?5
WHERE NOT EXISTS (
  SELECT 1 FROM messages WHERE ip_hash = ?4 AND created_at > ?5 - ${COOLDOWN_MS}
) AND (
  SELECT COUNT(*) FROM messages WHERE ip_hash = ?4 AND created_at > ?5 - ${HOUR_MS}
) < ${HOURLY_LIMIT}
RETURNING id`

// --- Validation ---

type ParsedMessage = { ok: true; name: string; body: string } | { ok: false; error: string }

// Something other than whitespace, control and zero-width characters.
const hasVisibleText = (text: string) => /[^\s\p{C}]/u.test(text)

export function parseMessage(input: unknown): ParsedMessage {
  const { name: rawName, body: rawBody } = (input ?? {}) as Record<string, unknown>
  const name = typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ') : ''
  const body = typeof rawBody === 'string' ? rawBody.trim() : ''

  if (!hasVisibleText(name) || name.length > NAME_MAX) {
    return { ok: false, error: `name must be 1–${NAME_MAX} characters` }
  }
  if (!hasVisibleText(body) || body.length > BODY_MAX) {
    return { ok: false, error: `message must be 1–${BODY_MAX} characters` }
  }
  return { ok: true, name, body }
}

export function parseAfter(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

// --- Rate-limit identity ---

// One IPv6 connection usually owns a whole /64 (the first four groups) and can
// switch address freely inside it, so limit the block rather than the address.
export function ipBlock(ip: string): string {
  if (!ip.includes(':')) return ip
  const [head, tail] = ip.split('::').map((part) => part.split(':').filter(Boolean))
  const gap = tail ? Math.max(0, 8 - head.length - tail.length) : 0
  const groups = [...head, ...Array<string>(gap).fill('0'), ...(tail ?? [])]
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')
}

// --- Name colours ---

// Light enough to read on both bubble colours.
export const NAME_COLORS = [
  '#ff8fa3', '#ffaf8a', '#ffd166', '#c5e478', '#7ee2a8', '#5eead4',
  '#67d4f5', '#8ab8ff', '#b3a4ff', '#dda0ff', '#ff9ee0', '#e6c79c',
]

// Author ids are random UUIDs, so the first 8 hex digits are already a random number.
export function nameColor(authorId: string): string {
  return NAME_COLORS[parseInt(authorId.slice(0, 8), 16) % NAME_COLORS.length]
}
