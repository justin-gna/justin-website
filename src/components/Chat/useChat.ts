import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage, ChatResponse } from '@/lib/chat'

const POLL_MS = 5_000

export type ChatStatus = 'loading' | 'ready' | 'error'

interface UseChat {
  messages: ChatMessage[]
  status: ChatStatus
  /** Resolves to an error message, or null once sent. */
  send: (name: string, body: string) => Promise<string | null>
}

// Requests can overlap (a poll and a send), so drop anything already shown.
function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const lastId = current.at(-1)?.id ?? 0
  const fresh = incoming.filter((message) => message.id > lastId)
  return fresh.length > 0 ? [...current, ...fresh] : current
}

export function useChat(): UseChat {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>('loading')
  const lastIdRef = useRef(0)

  const refresh = useCallback(async () => {
    try {
      const after = lastIdRef.current
      const response = await fetch(after ? `/api/chat?after=${after}` : '/api/chat')
      const result = (await response.json()) as ChatResponse<ChatMessage[]>
      if (!result.success) throw new Error(result.error)
      lastIdRef.current = Math.max(lastIdRef.current, result.data.at(-1)?.id ?? 0)
      setMessages((current) => merge(current, result.data))
      setStatus('ready')
    } catch {
      // Shown in the page; the next poll retries.
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    const poll = () => {
      if (!document.hidden) void refresh()
    }
    poll()
    const timer = setInterval(poll, POLL_MS)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [refresh])

  const send = useCallback(
    async (name: string, body: string) => {
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, body }),
        })
        const result = (await response.json()) as ChatResponse<{ id: number }>
        if (!result.success) return result.error
      } catch {
        return "couldn't reach the chat, check your connection and try again"
      }
      // Fetch rather than append locally, so messages others sent just before
      // this one aren't skipped.
      await refresh()
      return null
    },
    [refresh],
  )

  return { messages, status, send }
}
