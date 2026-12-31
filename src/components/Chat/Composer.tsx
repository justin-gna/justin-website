import { useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react'
import { BODY_MAX, NAME_MAX } from '@/lib/chat'
import styles from './Chat.module.scss'

const NAME_KEY = 'chat_name'

// Storage throws when the browser blocks it; the name just isn't remembered.
function readSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY)?.slice(0, NAME_MAX) ?? ''
  } catch {
    return ''
  }
}

const noSubscription = () => () => {}

interface ComposerProps {
  onSend: (name: string, body: string) => Promise<string | null>
}

function Composer({ onSend }: ComposerProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  // The saved name is only readable in the browser, so the server renders it empty.
  const savedName = useSyncExternalStore(noSubscription, readSavedName, () => '')
  const [typedName, setTypedName] = useState<string | null>(null)
  const name = typedName ?? savedName
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (sending) return
    if (!name.trim()) {
      setError('add your name first')
      nameRef.current?.focus()
      return
    }
    if (!body.trim()) return

    setSending(true)
    const failure = await onSend(name.trim(), body.trim())
    setSending(false)
    setError(failure)
    bodyRef.current?.focus()
    if (failure) return
    setBody('')
    try {
      localStorage.setItem(NAME_KEY, name.trim())
    } catch { /* not remembered */ }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // isComposing: Enter is picking a suggestion in an input method, not sending.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <form className={styles.composer} onSubmit={handleSubmit} autoComplete="off">
      <p className={styles.error} role="alert">{error}</p>
      <div className={styles.nameField}>
        <input
          ref={nameRef}
          className={styles.input}
          placeholder="who r u..."
          aria-label="your name"
          aria-describedby="chat-name-count"
          maxLength={NAME_MAX}
          value={name}
          onChange={(event) => {
            setTypedName(event.target.value)
            setError(null)
          }}
        />
        <span id="chat-name-count" className={styles.counter}>{name.length}/{NAME_MAX}</span>
      </div>
      <div className={styles.bodyField}>
        <textarea
          ref={bodyRef}
          className={styles.input}
          placeholder="what u wanna say..."
          aria-label="message"
          aria-describedby="chat-body-count"
          rows={1}
          maxLength={BODY_MAX}
          value={body}
          readOnly={sending}
          onChange={(event) => {
            setBody(event.target.value)
            setError(null)
          }}
          onKeyDown={handleKeyDown}
        />
        <span id="chat-body-count" className={styles.counter}>{body.length}/{BODY_MAX}</span>
      </div>
      <button type="submit" className={styles.send} disabled={sending} aria-label="send message">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M3 20.5v-6.8L13 12 3 10.3V3.5L22 12z" />
        </svg>
      </button>
    </form>
  )
}

export default Composer
