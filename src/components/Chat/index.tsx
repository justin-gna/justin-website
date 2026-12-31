'use client'

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChatMessage } from '@/lib/chat'
import Composer from './Composer'
import { useChat } from './useChat'
import styles from './Chat.module.scss'

// Within this many pixels of the end counts as "at the bottom".
const BOTTOM_SLACK = 60

const formatTime = (ms: number): string =>
  new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const formatDay = (ms: number): string =>
  new Date(ms).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })

function Bubble({ message }: { message: ChatMessage }) {
  return (
    <div className={`${styles.bubble} ${message.mine ? styles.mine : ''}`}>
      <bdi className={styles.name} style={{ color: message.color }}>{message.name}</bdi>
      {message.mine && <span className={styles.srOnly}>(you)</span>}
      <p className={styles.body} dir="auto">{message.body}</p>
      <time className={styles.time} dateTime={new Date(message.createdAt).toISOString()}>
        {formatTime(message.createdAt)}
      </time>
    </div>
  )
}

function Chat() {
  const { messages, status, send } = useChat()
  const feedRef = useRef<HTMLDivElement>(null)
  const followRef = useRef(true)
  const [atBottom, setAtBottom] = useState(true)

  const handleScroll = () => {
    const feed = feedRef.current
    if (!feed) return
    const isAtBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < BOTTOM_SLACK
    followRef.current = isAtBottom
    setAtBottom(isAtBottom)
  }

  const scrollToLatest = () => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight })
  }

  // Follow new messages unless the reader has scrolled up.
  useLayoutEffect(() => {
    if (followRef.current) scrollToLatest()
  }, [messages])

  // The feed shrinks when the composer grows or a phone keyboard opens.
  useEffect(() => {
    const feed = feedRef.current
    if (!feed) return
    const observer = new ResizeObserver(() => {
      if (followRef.current) feed.scrollTop = feed.scrollHeight
    })
    observer.observe(feed)
    return () => observer.disconnect()
  }, [])

  // The button disappears once we're at the bottom, so move focus off it first.
  const handleJump = () => {
    const feed = feedRef.current
    feed?.focus({ preventScroll: true })
    feed?.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' })
  }

  const handleSend = (name: string, body: string) => {
    followRef.current = true
    return send(name, body)
  }

  return (
    <section className={styles.chat} aria-labelledby="chat-title">
      <h2 id="chat-title" className={styles.title}>chat</h2>
      <div className={styles.panel}>
        <div className={styles.feedWrap}>
          <div ref={feedRef} className={styles.feed} onScroll={handleScroll} role="log" aria-label="messages" tabIndex={0}>
            {messages.length === 0 && (
              <p className={styles.notice}>
                {status === 'loading' && 'loading messages...'}
                {status === 'ready' && 'no messages yet, say hi!'}
                {status === 'error' && "couldn't load messages, retrying..."}
              </p>
            )}
            {messages.map((message, index) => {
              const day = formatDay(message.createdAt)
              const previous = messages[index - 1]
              return (
                <Fragment key={message.id}>
                  {(!previous || formatDay(previous.createdAt) !== day) && <p className={styles.day}>{day}</p>}
                  <Bubble message={message} />
                </Fragment>
              )
            })}
          </div>
          {!atBottom && (
            <button type="button" className={styles.latest} onClick={handleJump} aria-label="jump to latest messages">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
        {status === 'error' && messages.length > 0 && (
          <p className={styles.reconnecting} role="status">connection lost, retrying...</p>
        )}
        <Composer onSend={handleSend} />
      </div>
    </section>
  )
}

export default Chat
