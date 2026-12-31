import { createHash, randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import {
  INSERT_SQL,
  LATEST_SQL,
  NEWER_SQL,
  ipBlock,
  nameColor,
  parseAfter,
  parseMessage,
  type ChatMessage,
  type ChatResponse,
} from '@/lib/chat'
import { containsBlockedWord, maskProfanity } from '@/lib/profanity'

interface MessageRow {
  id: number
  author_id: string
  name: string
  body: string
  created_at: number
}

const AUTHOR_COOKIE = 'chat_author'
const AUTHOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 400 // the longest browsers allow
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

// Reuses the visitor's id, or makes one. Set on GET too, so it already exists
// before the first post and that post is recognised as theirs straight away.
function getAuthorId(request: NextRequest): string {
  const value = request.cookies.get(AUTHOR_COOKIE)?.value
  return value && UUID.test(value) ? value : randomUUID()
}

function respond<T>(payload: ChatResponse<T>, status: number, authorId?: string): NextResponse {
  const response = NextResponse.json(payload, { status, headers: { 'Cache-Control': 'no-store' } })
  if (authorId) {
    response.cookies.set(AUTHOR_COOKIE, authorId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/chat',
      maxAge: AUTHOR_COOKIE_MAX_AGE,
    })
  }
  return response
}

const fail = (error: string, status: number): NextResponse => respond({ success: false, error }, status)

function getIp(request: NextRequest): string | null {
  const ip = request.headers.get('cf-connecting-ip')
  return ip ?? (process.env.NODE_ENV === 'development' ? 'local' : null)
}

// author_id stays on the server: anyone holding it could pass as its owner.
function toMessage(row: MessageRow, authorId: string): ChatMessage {
  return {
    id: row.id,
    name: row.name,
    body: row.body,
    createdAt: row.created_at,
    color: nameColor(row.author_id),
    mine: row.author_id === authorId,
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authorId = getAuthorId(request)
  const after = parseAfter(request.nextUrl.searchParams.get('after'))
  try {
    const { DB } = getCloudflareContext().env
    const query = after === null ? DB.prepare(LATEST_SQL) : DB.prepare(NEWER_SQL).bind(after)
    const { results } = await query.all<MessageRow>()
    return respond({ success: true, data: results.map((row) => toMessage(row, authorId)) }, 200, authorId)
  } catch (error: unknown) {
    console.error('[chat] load failed:', error)
    return fail('failed to load messages', 500)
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Requiring JSON also blocks cross-site form posts.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return fail('invalid content type', 415)
  }

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return fail('invalid JSON', 400)
  }

  const message = parseMessage(input)
  if (!message.ok) return fail(message.error, 400)

  try {
    const { env } = getCloudflareContext()
    if (env.CHAT_DISABLED === 'true') return fail('chat is paused right now, try again later', 503)

    const ip = getIp(request)
    if (!env.IP_SALT || !ip) throw new Error(env.IP_SALT ? 'no client IP' : 'IP_SALT is not set')

    const { name, body } = message
    if (containsBlockedWord(name, env.BLOCKED_WORDS) || containsBlockedWord(body, env.BLOCKED_WORDS)) {
      return fail("please don't send that", 422)
    }

    const authorId = getAuthorId(request)
    const ipHash = createHash('sha256').update(ipBlock(ip) + env.IP_SALT).digest('hex')
    const saved = await env.DB.prepare(INSERT_SQL)
      .bind(authorId, maskProfanity(name), maskProfanity(body), ipHash, Date.now())
      .first<{ id: number }>()
    if (!saved) return fail("you're sending messages too fast, wait a bit and try again", 429)

    return respond({ success: true, data: { id: saved.id } }, 201, authorId)
  } catch (error: unknown) {
    console.error('[chat] send failed:', error)
    return fail('failed to send message', 500)
  }
}
