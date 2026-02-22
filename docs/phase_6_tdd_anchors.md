# Phase 6 — TDD Anchors (Test Scenarios)

## 6.1 Overview

This document consolidates all TDD anchors from the pseudocode phases into structured, testable scenarios organized by module. Each test follows the **Arrange → Act → Assert** pattern. Tests are categorized as Unit (U), Integration (I), or End-to-End (E2E).

---

## 6.2 Module: Configuration (`config.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| CFG-01 | `loadConfig()` returns valid config when all env vars set | U | Must |
| CFG-02 | `loadConfig()` throws `ConfigError` when `ANTHROPIC_API_KEY` missing | U | Must |
| CFG-03 | `loadConfig()` throws `ConfigError` when `AGENTDB_API_KEY` missing | U | Must |
| CFG-04 | `loadConfig()` throws `ConfigError` when `AGENTDB_API_URL` missing | U | Must |
| CFG-05 | `loadConfig()` uses default `maxContextMessages = 50` when env unset | U | Must |
| CFG-06 | `loadConfig()` uses default `databaseName` when env unset | U | Should |
| CFG-07 | Numeric config values are parsed as positive integers | U | Must |

### Sample Test Structure
```
TEST "CFG-01: loadConfig returns valid config":
  ARRANGE: Set all required environment variables
  ACT: result = loadConfig()
  ASSERT: result.anthropicApiKey IS NOT empty
  ASSERT: result.agentDbApiKey IS NOT empty
  ASSERT: result.maxContextMessages === 50
```

---

## 6.3 Module: Database (`database.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| DB-01 | `initializeDatabase()` returns valid connection | I | Must |
| DB-02 | `initializeDatabase()` retries on transient failure | I | Must |
| DB-03 | `initializeDatabase()` throws after max retries | I | Must |
| DB-04 | `initializeSchema()` creates all tables idempotently | I | Must |
| DB-05 | `initializeSchema()` creates all indexes | I | Should |
| DB-06 | Running schema init twice does not error | I | Must |

---

## 6.4 Module: User Repository (`repositories/userRepository.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| USR-01 | `findOrCreate()` creates new user on first interaction | U | Must |
| USR-02 | `findOrCreate()` returns existing user on subsequent calls | U | Must |
| USR-03 | `findOrCreate()` sets `firstSeenAt` and `lastSeenAt` | U | Must |
| USR-04 | `update()` modifies user fields correctly | U | Must |
| USR-05 | `update()` refreshes `updatedAt` timestamp | U | Must |
| USR-06 | `findById()` returns null for non-existent user | U | Must |

### Sample Test Structure
```
TEST "USR-01: findOrCreate creates new user":
  ARRANGE: Empty database, userId = "test-uuid-123"
  ACT: user = await userRepository.findOrCreate(db, "test-uuid-123")
  ASSERT: user.id === "test-uuid-123"
  ASSERT: user.name IS null
  ASSERT: user.totalSessions === 0
  ASSERT: user.firstSeenAt IS a valid ISO timestamp
```

---

## 6.5 Module: Session Repository (`repositories/sessionRepository.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| SES-01 | `create()` creates new session with correct userId | U | Must |
| SES-02 | `create()` sets `startedAt` and `endedAt = null` | U | Must |
| SES-03 | `update()` sets `endedAt` and `summary` on session end | U | Must |
| SES-04 | `incrementMessageCount()` increments correctly | U | Must |
| SES-05 | `findByUserId()` returns sessions ordered by startedAt DESC | U | Should |
| SES-06 | `findActive()` returns session with `endedAt = null` | U | Should |

---

## 6.6 Module: Message Repository (`repositories/messageRepository.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| MSG-01 | `create()` saves message with correct fields | U | Must |
| MSG-02 | `create()` rejects empty content | U | Must |
| MSG-03 | `create()` rejects invalid role | U | Must |
| MSG-04 | `findRecent()` returns last N messages in chronological order | U | Must |
| MSG-05 | `findRecent()` limits results to maxContextMessages | U | Must |
| MSG-06 | `findBySessionId()` returns all messages for a session | U | Must |
| MSG-07 | `findRecent()` returns empty array for new session | U | Must |

---

## 6.7 Module: Memory Repository (`repositories/memoryRepository.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| MEM-01 | `create()` inserts memory with UUID and timestamps | U | Must |
| MEM-02 | `findById()` returns memory for valid ID | U | Must |
| MEM-03 | `findById()` returns null for non-existent ID | U | Must |
| MEM-04 | `findByUserId()` returns only active memories by default | U | Must |
| MEM-05 | `findSimilar()` finds memory with matching category + content | U | Must |
| MEM-06 | `findSimilar()` returns null when no match | U | Must |
| MEM-07 | `invalidate()` sets `isActive = false` | U | Must |
| MEM-08 | `updateConfidence()` clamps value to [0.0, 1.0] | U | Must |
| MEM-09 | `markRecalled()` increments `recallCount` and sets `lastRecalledAt` | U | Must |
| MEM-10 | `findRelevant()` returns memories matching keywords | U | Must |
| MEM-11 | `findRelevant()` returns only active memories | U | Must |
| MEM-12 | `findRelevant()` limits to maxResults | U | Must |

---

## 6.8 Module: Memory Extraction (`services/memoryExtraction.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| EXT-01 | Extracts personal facts from explicit statements | I | Must |
| EXT-02 | Extracts preferences from user messages | I | Must |
| EXT-03 | Extracts relationship info (family, pets) | I | Must |
| EXT-04 | Returns empty array for trivial messages (<10 chars) | U | Must |
| EXT-05 | Returns empty array when LLM finds nothing extractable | U | Must |
| EXT-06 | Handles LLM JSON parse errors gracefully | U | Must |
| EXT-07 | Validates extracted memory categories | U | Must |
| EXT-08 | Validates confidence scores in [0.0, 1.0] range | U | Must |
| EXT-09 | Detects contradictions with existing memories | U | Must |
| EXT-10 | Reinforces (boosts confidence) duplicate memories | U | Should |
| EXT-11 | Invalidates old memory on contradiction | U | Must |

### Sample Test Structure
```
TEST "EXT-01: Extracts personal facts":
  ARRANGE: userMessage = "Benim adım Ali, İstanbul'da yaşıyorum"
  MOCK: LLM returns [
    { category: "personal_fact", content: "Adı Ali", confidence: 0.95 },
    { category: "personal_fact", content: "İstanbul'da yaşıyor", confidence: 0.9 }
  ]
  ACT: result = await extractMemoriesWithLLM(config, userMessage, "")
  ASSERT: result.length === 2
  ASSERT: result[0].category === "personal_fact"
  ASSERT: result[0].confidence >= 0.8
```

---

## 6.9 Module: Emotional State (`services/emotionDetection.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| EMO-01 | Detects happy emotion from positive messages | I | Should |
| EMO-02 | Detects sad emotion from negative messages | I | Should |
| EMO-03 | Returns neutral for ambiguous messages | U | Should |
| EMO-04 | Intensity is within [0.0, 1.0] range | U | Must |
| EMO-05 | Handles LLM failure gracefully (returns null) | U | Must |
| EMO-06 | Saves detected emotion to database | I | Should |

---

## 6.10 Module: Conversation Flow (`services/conversationService.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| CONV-01 | Builds conversation context with recent messages | U | Must |
| CONV-02 | Builds context with relevant memories | U | Must |
| CONV-03 | System prompt includes user name when known | U | Must |
| CONV-04 | System prompt excludes name for unknown users | U | Must |
| CONV-05 | LLM messages are in correct order (system, memories, history) | U | Must |
| CONV-06 | Handles Claude API rate limiting with retry | I | Must |
| CONV-07 | Returns fallback response on API error | I | Must |
| CONV-08 | Session is ended correctly with summary | I | Must |

---

## 6.11 Module: Input Validation (`utils/validation.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| VAL-01 | Trims whitespace from input | U | Must |
| VAL-02 | Rejects empty/whitespace-only input | U | Must |
| VAL-03 | Rejects input exceeding 10,000 characters | U | Must |
| VAL-04 | Sanitizes control characters | U | Must |
| VAL-05 | Accepts valid multi-line input | U | Must |
| VAL-06 | Validates userId is non-empty string | U | Must |

---

## 6.12 Module: Relevance Scoring (`services/relevanceScoring.ts`)

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| REL-01 | Higher score for keyword matches | U | Must |
| REL-02 | Higher score for recent memories | U | Must |
| REL-03 | Higher score for high-confidence memories | U | Should |
| REL-04 | Score is between 0.0 and 1.0 | U | Must |
| REL-05 | `extractKeywords()` removes stop words | U | Must |
| REL-06 | `extractKeywords()` filters words shorter than 4 chars | U | Must |
| REL-07 | `extractKeywords()` returns unique, lowercase words | U | Must |

---

## 6.13 End-to-End Test Scenarios

| ID | Test Description | Type | Priority |
|----|-----------------|------|----------|
| E2E-01 | New user: first conversation creates profile and session | E2E | Must |
| E2E-02 | Returning user: agent greets by name | E2E | Must |
| E2E-03 | Agent recalls a fact from a previous session | E2E | Must |
| E2E-04 | Agent updates a contradicted memory | E2E | Must |
| E2E-05 | Session ends with summary generated | E2E | Should |
| E2E-06 | System recovers from transient DB failure | E2E | Should |
| E2E-07 | Full conversation with memory extraction cycle | E2E | Must |
