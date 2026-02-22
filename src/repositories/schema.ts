/**
 * Database schema initialization.
 * Creates all tables and indexes idempotently (CREATE TABLE IF NOT EXISTS).
 * Call once on startup before any repository operations.
 *
 * TEST: Schema initialization creates all tables idempotently
 * TEST: Schema initialization creates all required indexes
 * TEST: Schema initialization is safe to run multiple times
 */

import type { AgentDbClient } from "../clients/agentdb-client.js";
import { SchemaError } from "../utils/errors.js";
import { info, error as logError } from "../utils/logger.js";

// ─── Table DDL Statements ────────────────────────────────────────────────────

const CREATE_USERS = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT,
  language      TEXT DEFAULT 'tr',
  first_seen_at TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL,
  total_sessions INTEGER DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
)`;

const CREATE_SESSIONS = `
CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  started_at    TEXT NOT NULL,
  ended_at      TEXT,
  summary       TEXT,
  message_count INTEGER DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
)`;

const CREATE_MESSAGES = `
CREATE TABLE IF NOT EXISTS messages (
  id            TEXT PRIMARY KEY,
  session_id    TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  role          TEXT NOT NULL,
  content       TEXT NOT NULL,
  timestamp     TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
)`;

const CREATE_MEMORIES = `
CREATE TABLE IF NOT EXISTS memories (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  category          TEXT NOT NULL,
  content           TEXT NOT NULL,
  source_message_id TEXT,
  confidence        REAL DEFAULT 1.0,
  is_active         INTEGER DEFAULT 1,
  learned_at        TEXT NOT NULL,
  last_recalled_at  TEXT,
  recall_count      INTEGER DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
)`;

const CREATE_USER_PREFERENCES = `
CREATE TABLE IF NOT EXISTS user_preferences (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  key        TEXT NOT NULL,
  value      TEXT NOT NULL,
  learned_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, key)
)`;

const CREATE_EMOTIONAL_STATES = `
CREATE TABLE IF NOT EXISTS emotional_states (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  session_id        TEXT NOT NULL,
  emotion           TEXT NOT NULL,
  intensity         REAL DEFAULT 0.5,
  detected_at       TEXT NOT NULL,
  source_message_id TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (session_id) REFERENCES sessions(id)
)`;

// ─── Index DDL Statements ─────────────────────────────────────────────────────

const INDEXES: readonly { sql: string; table: string }[] = [
  { sql: "CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)", table: "sessions" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at)", table: "sessions" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id)", table: "messages" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id)", table: "messages" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)", table: "messages" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_memories_user_id ON memories(user_id)", table: "memories" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_memories_category ON memories(category)", table: "memories" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_memories_user_category ON memories(user_id, category)", table: "memories" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_memories_is_active ON memories(is_active)", table: "memories" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id)", table: "user_preferences" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_emotional_states_user_id ON emotional_states(user_id)", table: "emotional_states" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_emotional_states_session_id ON emotional_states(session_id)", table: "emotional_states" },
];

const TABLE_DDLS: readonly { sql: string; name: string }[] = [
  { sql: CREATE_USERS, name: "users" },
  { sql: CREATE_SESSIONS, name: "sessions" },
  { sql: CREATE_MESSAGES, name: "messages" },
  { sql: CREATE_MEMORIES, name: "memories" },
  { sql: CREATE_USER_PREFERENCES, name: "user_preferences" },
  { sql: CREATE_EMOTIONAL_STATES, name: "emotional_states" },
];

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Initialize the full database schema.
 * Idempotent — safe to call on every startup.
 *
 * @param client - Connected AgentDbClient instance
 * @throws {SchemaError} if any DDL statement fails
 */
export async function initializeSchema(client: AgentDbClient): Promise<void> {
  info("Initializing database schema...");

  for (const { sql, name } of TABLE_DDLS) {
    try {
      await client.execute({ sql });
      info(`Table ready: ${name}`);
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      logError(`Failed to create table: ${name}`, cause);
      throw new SchemaError(
        `Schema initialization failed for table '${name}': ${cause.message}`,
        name,
        cause
      );
    }
  }

  for (const { sql, table } of INDEXES) {
    try {
      await client.execute({ sql });
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      logError(`Failed to create index on table: ${table}`, cause);
      throw new SchemaError(
        `Index creation failed on table '${table}': ${cause.message}`,
        table,
        cause
      );
    }
  }

  info("Database schema initialized successfully");
}
