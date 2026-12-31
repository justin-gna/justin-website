// The Worker bindings this app uses, merged into OpenNext's CloudflareEnv.
// Hand-written because `wrangler types` generates globals that clash with the DOM lib.

interface ChatStatement {
  bind(...values: (string | number)[]): ChatStatement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
}

interface CloudflareEnv {
  DB: { prepare(sql: string): ChatStatement }
  IP_SALT?: string
  BLOCKED_WORDS?: string
  CHAT_DISABLED?: string
}
