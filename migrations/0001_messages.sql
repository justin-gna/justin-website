-- AUTOINCREMENT: clients poll with "id > last seen", so the id of a deleted
-- message must never be handed out again.
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  length INTEGER GENERATED ALWAYS AS (length(body)) STORED,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL -- unix ms, UTC
);

-- Serves the rate-limit check that runs on every post.
CREATE INDEX idx_messages_ip_hash_created_at ON messages (ip_hash, created_at);
