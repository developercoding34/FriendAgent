# Phase 2 — Database Schema (AgentDB / SQLite)

## 2.1 Overview

All persistent state is stored in AgentDB (SQLite-backed cloud storage). Each user gets data isolation through `user_id` foreign keys. The schema is initialized on first connection via idempotent `CREATE TABLE IF NOT EXISTS` statements.

---

## 2.2 Entity Relationship Diagram (Textual)

```
users 1──────* sessions
users 1──────* memories
users 1──────* user_preferences
sessions 1───* messages
sessions 1───* emotional_states
memories *───1 users
```

---

## 2.3 Table Definitions (SQL DDL)

### 2.3.1 `users` — User Profiles

```sql
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,         -- UUID, same as external userId
  name          TEXT,                     -- Display name (learned from conversation)
  language      TEXT DEFAULT 'tr',        -- Preferred language code
  first_seen_at TEXT NOT NULL,            -- ISO 8601 timestamp
  last_seen_at  TEXT NOT NULL,            -- ISO 8601 timestamp
  total_sessions INTEGER DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
```

### 2.3.2 `sessions` — Conversation Sessions

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,         -- UUID
  user_id       TEXT NOT NULL,
  started_at    TEXT NOT NULL,            -- ISO 8601
  ended_at      TEXT,                     -- ISO 8601, NULL if active
  summary       TEXT,                     -- AI-generated session summary
  message_count INTEGER DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at);
```

### 2.3.3 `messages` — Conversation Messages

```sql
CREATE TABLE IF NOT EXISTS messages (
  id            TEXT PRIMARY KEY,         -- UUID
  session_id    TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  role          TEXT NOT NULL,            -- 'user' | 'assistant'
  content       TEXT NOT NULL,
  timestamp     TEXT NOT NULL,            -- ISO 8601
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
```

### 2.3.4 `memories` — Learned Facts & Memories

```sql
CREATE TABLE IF NOT EXISTS memories (
  id            TEXT PRIMARY KEY,         -- UUID
  user_id       TEXT NOT NULL,
  category      TEXT NOT NULL,            -- 'personal_fact' | 'preference' | 'event' | 'relationship' | 'emotion'
  content       TEXT NOT NULL,            -- The fact/memory text
  source_message_id TEXT,                 -- Reference to originating message
  confidence    REAL DEFAULT 1.0,         -- 0.0 to 1.0
  is_active     INTEGER DEFAULT 1,        -- 1 = active, 0 = invalidated
  learned_at    TEXT NOT NULL,            -- ISO 8601
  last_recalled_at TEXT,                  -- ISO 8601, last time this was used
  recall_count  INTEGER DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_memories_user_id ON memories(user_id);
CREATE INDEX IF NOT EXISTS idx_memories_category ON memories(category);
CREATE INDEX IF NOT EXISTS idx_memories_user_category ON memories(user_id, category);
CREATE INDEX IF NOT EXISTS idx_memories_is_active ON memories(is_active);
```

### 2.3.5 `user_preferences` — User Preferences (Key-Value)

```sql
CREATE TABLE IF NOT EXISTS user_preferences (
  id            TEXT PRIMARY KEY,         -- UUID
  user_id       TEXT NOT NULL,
  key           TEXT NOT NULL,            -- e.g. 'favorite_color', 'music_genre'
  value         TEXT NOT NULL,
  learned_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, key)
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
```

### 2.3.6 `emotional_states` — Emotional State Tracking

```sql
CREATE TABLE IF NOT EXISTS emotional_states (
  id            TEXT PRIMARY KEY,         -- UUID
  user_id       TEXT NOT NULL,
  session_id    TEXT NOT NULL,
  emotion       TEXT NOT NULL,            -- 'happy' | 'sad' | 'angry' | 'anxious' | 'neutral' | 'excited'
  intensity     REAL DEFAULT 0.5,         -- 0.0 to 1.0
  detected_at   TEXT NOT NULL,            -- ISO 8601
  source_message_id TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE INDEX IF NOT EXISTS idx_emotional_states_user_id ON emotional_states(user_id);
CREATE INDEX IF NOT EXISTS idx_emotional_states_session_id ON emotional_states(session_id);
```

---

## 2.4 Schema Initialization Strategy

```
FUNCTION initializeSchema(connection):
  // TEST: Schema initialization creates all tables idempotently
  FOR EACH tableDDL IN [users, sessions, messages, memories, user_preferences, emotional_states]:
    EXECUTE connection.execute({ sql: tableDDL })
  END FOR

  FOR EACH indexDDL IN allIndexStatements:
    EXECUTE connection.execute({ sql: indexDDL })
  END FOR

  LOG "Database schema initialized successfully"
END FUNCTION
```

---

## 2.5 Data Retention & Pruning

- Messages older than 90 days MAY be archived (configurable).
- Invalidated memories (`is_active = 0`) older than 30 days MAY be purged.
- Session summaries are retained indefinitely for long-term context.
- Active memories are never automatically deleted.

---

## 2.6 Migration Strategy

- All DDL uses `CREATE TABLE IF NOT EXISTS` for forward compatibility.
- Future schema changes will use a `schema_version` table:

```sql
CREATE TABLE IF NOT EXISTS schema_version (
  version   INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```
