# Phase 3 — Domain Models (TypeScript Interfaces)

## 3.1 Overview

All entities are defined as TypeScript interfaces with strict typing. These models map directly to the database schema in [Phase 2](phase_2_database_schema.md) and serve as the contract between modules.

---

## 3.2 Core Enumerations

```typescript
// Memory categories for classifying learned information
type MemoryCategory =
  | "personal_fact"    // Name, birthday, occupation, etc.
  | "preference"       // Likes, dislikes, favorites
  | "event"            // Past or upcoming events
  | "relationship"     // Family, friends, pets
  | "emotion";         // Emotional experiences or patterns

// Supported emotional states
type EmotionType =
  | "happy"
  | "sad"
  | "angry"
  | "anxious"
  | "neutral"
  | "excited";

// Message sender role
type MessageRole = "user" | "assistant";

// Session status
type SessionStatus = "active" | "ended";
```

---

## 3.3 User Entity

```typescript
interface User {
  id: string;               // UUID — matches external userId
  name: string | null;      // Display name, learned from conversation
  language: string;         // ISO 639-1 language code, default "tr"
  firstSeenAt: string;      // ISO 8601 timestamp
  lastSeenAt: string;       // ISO 8601 timestamp
  totalSessions: number;    // Running count of sessions
  createdAt: string;        // ISO 8601
  updatedAt: string;        // ISO 8601
}

// TEST: User entity maps correctly from DB row
// TEST: Default language is "tr"
// TEST: name can be null for new users
```

---

## 3.4 Session Entity

```typescript
interface Session {
  id: string;               // UUID
  userId: string;           // FK → User.id
  startedAt: string;        // ISO 8601
  endedAt: string | null;   // ISO 8601, null if active
  summary: string | null;   // AI-generated summary
  messageCount: number;     // Running count
  createdAt: string;        // ISO 8601
}

// TEST: Active session has endedAt === null
// TEST: Ended session has non-null endedAt and summary
```

---

## 3.5 Message Entity

```typescript
interface Message {
  id: string;               // UUID
  sessionId: string;        // FK → Session.id
  userId: string;           // FK → User.id
  role: MessageRole;        // "user" | "assistant"
  content: string;          // Message text
  timestamp: string;        // ISO 8601
  createdAt: string;        // ISO 8601
}

// TEST: Message role is either "user" or "assistant"
// TEST: Content is non-empty string
```

---

## 3.6 Memory Entity

```typescript
interface Memory {
  id: string;               // UUID
  userId: string;           // FK → User.id
  category: MemoryCategory; // Classification
  content: string;          // The fact/memory text
  sourceMessageId: string | null;  // FK → Message.id (optional)
  confidence: number;       // 0.0 to 1.0
  isActive: boolean;        // true = current, false = invalidated
  learnedAt: string;        // ISO 8601
  lastRecalledAt: string | null;   // ISO 8601
  recallCount: number;      // Times this memory was recalled
  createdAt: string;        // ISO 8601
  updatedAt: string;        // ISO 8601
}

// TEST: Confidence is between 0.0 and 1.0 inclusive
// TEST: isActive defaults to true
// TEST: recallCount starts at 0
```

---

## 3.7 User Preference Entity

```typescript
interface UserPreference {
  id: string;               // UUID
  userId: string;           // FK → User.id
  key: string;              // Preference key (e.g., "favorite_color")
  value: string;            // Preference value
  learnedAt: string;        // ISO 8601
  updatedAt: string;        // ISO 8601
}

// TEST: key is a non-empty string
// TEST: (userId, key) pair is unique
```

---

## 3.8 Emotional State Entity

```typescript
interface EmotionalState {
  id: string;               // UUID
  userId: string;           // FK → User.id
  sessionId: string;        // FK → Session.id
  emotion: EmotionType;     // Detected emotion
  intensity: number;        // 0.0 to 1.0
  detectedAt: string;       // ISO 8601
  sourceMessageId: string | null;  // FK → Message.id
  createdAt: string;        // ISO 8601
}

// TEST: Intensity is between 0.0 and 1.0 inclusive
// TEST: emotion is a valid EmotionType
```

---

## 3.9 Composite / DTO Types

```typescript
// Context bundle passed to LLM for each turn
interface ConversationContext {
  user: User;
  currentSession: Session;
  recentMessages: Message[];       // Last N messages for context window
  relevantMemories: Memory[];      // Memories relevant to current topic
  currentEmotion: EmotionalState | null;
  userPreferences: UserPreference[];
}

// TEST: recentMessages is ordered by timestamp ascending
// TEST: relevantMemories contains only isActive === true

// Result of memory extraction from a message
interface ExtractedMemory {
  category: MemoryCategory;
  content: string;
  confidence: number;
}

// TEST: ExtractedMemory has valid category
// TEST: confidence is within valid range

// Configuration for the agent (loaded from environment)
interface AgentConfig {
  agentDbApiUrl: string;       // AgentDB API endpoint
  agentDbApiKey: string;       // AgentDB API key (from env)
  anthropicApiKey: string;     // Claude API key (from env)
  databaseName: string;        // AgentDB database name
  maxContextMessages: number;  // Max messages in context window
  maxRelevantMemories: number; // Max memories to include
  sessionTimeoutMinutes: number; // Auto-end session after inactivity
}

// TEST: All config values are non-empty strings where expected
// TEST: Numeric config values are positive integers
// TEST: No config value is hardcoded — all from environment
```

---

## 3.10 Database Row Mapping Types

```typescript
// Raw row from SQLite (all values are string/number/null)
interface DbRow {
  [key: string]: string | number | null;
}

// Mapper functions signature
type RowMapper<T> = (row: DbRow) => T;

// TEST: RowMapper correctly converts snake_case DB columns to camelCase TS fields
// TEST: RowMapper handles null values appropriately
// TEST: RowMapper converts integer booleans (0/1) to TypeScript booleans
```

---

## 3.11 Validation Constraints

| Entity | Field | Constraint |
|--------|-------|-----------|
| User | id | Non-empty UUID string |
| User | language | 2-letter ISO 639-1 code |
| Message | content | Non-empty, max 10,000 chars |
| Message | role | Must be "user" or "assistant" |
| Memory | confidence | 0.0 ≤ x ≤ 1.0 |
| Memory | category | Must be valid MemoryCategory |
| EmotionalState | intensity | 0.0 ≤ x ≤ 1.0 |
| EmotionalState | emotion | Must be valid EmotionType |
| UserPreference | key | Non-empty, alphanumeric + underscore |
| AgentConfig | all keys | Non-empty, from environment |
