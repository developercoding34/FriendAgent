# 📋 Persistent Memory Friend Agent — Master Specification

> **Version:** 1.0.0  
> **Date:** 2026-02-22  
> **Status:** Design Complete — Ready for Implementation

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Functional Requirements](#2-functional-requirements)
3. [Database Schema](#3-database-schema)
4. [Domain Models](#4-domain-models)
5. [Conversation Flow Pseudocode](#5-conversation-flow-pseudocode)
6. [Memory Management Pseudocode](#6-memory-management-pseudocode)
7. [TDD Test Scenarios](#7-tdd-test-scenarios)
8. [Edge Cases & Error Handling](#8-edge-cases--error-handling)
9. [Module Structure](#9-module-structure)

---

## 1. Project Overview

A persistent-memory, general-purpose AI friend agent built with TypeScript. The agent conducts warm, natural conversations, remembers past interactions, and stores learned user information permanently via AgentDB.

### Technology Stack

| Component | Technology |
|-----------|-----------|
| Language | TypeScript (Node.js) |
| LLM | Claude Agent SDK (`@anthropic-ai/sdk`) |
| Database | AgentDB (`@agentdb/sdk`) — SQLite over cloud |
| Config | `dotenv` for environment variable management |
| Testing | Vitest |

### Design Principles

- **Modular:** Each concern in its own module (< 500 lines per file)
- **Testable:** TDD anchors at every decision point
- **Secure:** No hardcoded secrets; all input validated
- **Resilient:** Graceful degradation on external service failures
- **Conversational:** Warm, empathetic, memory-aware interactions

📄 **Full details:** [Phase 1 — Requirements](phase_1_requirements.md)

---

## 2. Functional Requirements

### Core Capabilities

| ID | Requirement | Priority |
|----|------------|----------|
| FR-01 | Natural, warm conversation in user's language | Must-have |
| FR-02 | User identification by unique userId | Must-have |
| FR-03 | Persistent user profile (name, preferences, facts) | Must-have |
| FR-04 | Conversation history with timestamps | Must-have |
| FR-05 | Learned facts & memories with categorization | Must-have |
| FR-06 | Emotional state tracking and adaptation | Should-have |
| FR-07 | Memory search & relevance-ranked retrieval | Must-have |
| FR-08 | Session lifecycle management | Must-have |

### Non-Functional Requirements

- Response time < 5s (excluding LLM latency)
- Memory retrieval < 500ms for 10K facts
- Per-user data isolation
- Retry logic with exponential backoff
- Degraded mode when DB unavailable

📄 **Full details:** [Phase 1 — Requirements](phase_1_requirements.md)

---

## 3. Database Schema

Six tables in AgentDB (SQLite), all created idempotently:

| Table | Purpose | Key Relationships |
|-------|---------|-------------------|
| `users` | User profiles | PK: id |
| `sessions` | Conversation sessions | FK: user_id → users |
| `messages` | Individual messages | FK: session_id → sessions, user_id → users |
| `memories` | Learned facts & memories | FK: user_id → users |
| `user_preferences` | Key-value preferences | FK: user_id → users, UNIQUE(user_id, key) |
| `emotional_states` | Emotion tracking | FK: user_id → users, session_id → sessions |

### Key Design Decisions

- All IDs are UUIDs (TEXT in SQLite)
- All timestamps are ISO 8601 strings
- Memories have `confidence` (0.0–1.0) and `is_active` flag for soft-delete
- Indexes on all foreign keys and frequently queried columns

📄 **Full details:** [Phase 2 — Database Schema](phase_2_database_schema.md)

---

## 4. Domain Models

### TypeScript Interfaces

```
User              — id, name, language, firstSeenAt, lastSeenAt, totalSessions
Session           — id, userId, startedAt, endedAt, summary, messageCount
Message           — id, sessionId, userId, role, content, timestamp
Memory            — id, userId, category, content, confidence, isActive, recallCount
UserPreference    — id, userId, key, value
EmotionalState    — id, userId, sessionId, emotion, intensity, detectedAt
```

### Enumerations

```
MemoryCategory    — personal_fact | preference | event | relationship | emotion
EmotionType       — happy | sad | angry | anxious | neutral | excited
MessageRole       — user | assistant
```

### Composite Types

```
ConversationContext — Bundles user, session, messages, memories, emotion, preferences
ExtractedMemory    — Output of LLM extraction: category, content, confidence
AgentConfig        — All configuration values from environment
```

📄 **Full details:** [Phase 3 — Domain Models](phase_3_domain_models.md)

---

## 5. Conversation Flow Pseudocode

### Main Agent Loop

```
main()
  → loadConfig()
  → initializeDatabase(config)
  → initializeSchema(connection)
  → startConversationLoop(config, connection)
      → promptForUserId()
      → userRepository.findOrCreate(userId)
      → sessionRepository.create(userId)
      → LOOP:
          → readUserInput()
          → validateUserInput(input)
          → messageRepository.create(userMessage)
          → buildConversationContext(...)
          → callClaudeAgent(config, systemPrompt, context)
          → messageRepository.create(assistantMessage)
          → SPAWN extractAndSaveMemories(...)
          → SPAWN detectAndSaveEmotion(...)
          → displayResponse()
      → endSession(summary)
```

### Key Functions

| Function | Purpose |
|----------|---------|
| `loadConfig()` | Validates and loads environment variables |
| `initializeDatabase()` | Connects to AgentDB with retry |
| `buildConversationContext()` | Assembles messages + memories + emotion |
| `buildSystemPrompt()` | Personality + user info + memory instructions |
| `buildLLMMessages()` | System + memory context + history |
| `callClaudeAgent()` | Claude API call with retry |
| `endSession()` | Generates summary, updates user stats |
| `validateUserInput()` | Trim, length check, sanitize |

📄 **Full details:** [Phase 4 — Conversation Flow](phase_4_conversation_flow.md)

---

## 6. Memory Management Pseudocode

### Memory Extraction Pipeline

```
extractAndSaveMemories(message)
  → Skip if message < 10 chars
  → extractMemoriesWithLLM(userText, assistantText)
      → LLM extracts JSON array of {category, content, confidence}
      → Validate and filter results
  → FOR EACH extracted:
      → findSimilar(userId, category, content)
      → IF contradiction → invalidate old + save new
      → IF duplicate → boost confidence
      → IF new → save memory
```

### Memory Retrieval & Scoring

```
findRelevantMemories(userId, currentInput, maxResults)
  → extractKeywords(currentInput)
  → LIKE-based search across memories
  → Fetch recent high-confidence memories
  → Deduplicate by ID
  → Score: keyword match (40%) + recency (30%) + confidence (20%) + recall freq (10%)
  → Return top-N ranked results
```

### Emotional State Detection

```
detectAndSaveEmotion(userMessage)
  → LLM returns {emotion, intensity}
  → Save to emotional_states table
  → Non-blocking, failure-safe
```

📄 **Full details:** [Phase 5 — Memory Management](phase_5_memory_management.md)

---

## 7. TDD Test Scenarios

### Test Count Summary

| Module | Unit | Integration | E2E | Total |
|--------|------|-------------|-----|-------|
| Configuration | 7 | — | — | 7 |
| Database | — | 6 | — | 6 |
| User Repository | 6 | — | — | 6 |
| Session Repository | 6 | — | — | 6 |
| Message Repository | 7 | — | — | 7 |
| Memory Repository | 12 | — | — | 12 |
| Memory Extraction | 5 | 6 | — | 11 |
| Emotional State | 3 | 3 | — | 6 |
| Conversation Flow | 8 | — | — | 8 |
| Input Validation | 6 | — | — | 6 |
| Relevance Scoring | 7 | — | — | 7 |
| End-to-End | — | — | 7 | 7 |
| **Total** | **67** | **15** | **7** | **89** |

### Critical Test Paths

1. **New user onboarding:** Empty DB → create profile → first conversation → memory saved
2. **Returning user recognition:** Load profile → greet by name → recall past facts
3. **Memory contradiction:** Store fact A → user corrects to B → A invalidated, B saved
4. **Degraded mode:** DB fails → conversation continues → reconnect → flush queue
5. **Input boundary:** Empty input, max-length input, control characters, multi-language

📄 **Full details:** [Phase 6 — TDD Anchors](phase_6_tdd_anchors.md)

---

## 8. Edge Cases & Error Handling

### Error Hierarchy

```
AppError
├── ConfigError
├── DatabaseError (ConnectionError, QueryError, SchemaError)
├── ValidationError
├── LLMError (RateLimitError, APITimeoutError, ParseError)
└── SessionError
```

### Critical Edge Cases

| Category | Count | Key Scenarios |
|----------|-------|---------------|
| Configuration | 5 | Missing keys, invalid values, empty strings |
| Database | 5 | Timeout, drop, schema corruption, storage full |
| User Management | 5 | First-time user, empty ID, special chars |
| Messaging | 7 | Empty, too long, control chars, first message |
| Memory | 9 | No memories, contradictions, duplicates, sensitive data |
| Emotional State | 4 | Detection failure, ambiguity, rapid mood swings |
| LLM (Claude) | 6 | Rate limit, timeout, invalid response, context overflow |
| **Total** | **41** | |

### Degraded Mode

When AgentDB is unavailable:
- Conversation continues with in-memory state
- Writes queued for later flush
- Agent informs user about temporary memory issue
- Auto-reconnect on next opportunity

### Sensitive Data Filtering

Memories are filtered for credit card numbers, passwords, SSN/TC Kimlik patterns before storage.

📄 **Full details:** [Phase 7 — Edge Cases](phase_7_edge_cases.md)

---

## 9. Module Structure

### Architecture Layers

```
┌─────────────────────────────────────────┐
│            Entry Point (index.ts)        │
├──────────────┬──────────────────────────┤
│   Config     │    Database Init          │
├──────────────┴──────────────────────────┤
│            Services Layer                │
│  ┌──────────────────────────────────┐   │
│  │ conversationService              │   │
│  │ memoryExtraction                 │   │
│  │ memoryRetrieval                  │   │
│  │ emotionDetection                 │   │
│  │ promptBuilder                    │   │
│  │ sessionManager                   │   │
│  └──────────────────────────────────┘   │
├─────────────────────────────────────────┤
│           Repositories Layer             │
│  user | session | message | memory |    │
│  preference | emotionalState            │
├─────────────────────────────────────────┤
│           Clients Layer                  │
│  anthropicClient | agentDbClient        │
├─────────────────────────────────────────┤
│           Utilities Layer                │
│  validation | logger | errors | retry | │
│  sanitizer | mappers                    │
├─────────────────────────────────────────┤
│           Types Layer                    │
│  entities | enums | dto | config        │
└─────────────────────────────────────────┘
```

### File Count & Size Budget

| Area | Files | Est. Lines |
|------|-------|-----------|
| Entry + Config + DB | 3 | ~260 |
| Types | 5 | ~160 |
| Repositories | 7 | ~600 |
| Services | 7 | ~600 |
| Utilities | 7 | ~360 |
| Clients | 2 | ~160 |
| **Total src/** | **31** | **~2,140** |
| Tests | 16 | ~1,200 |
| **Grand Total** | **47** | **~3,340** |

📄 **Full details:** [Phase 8 — Module Structure](phase_8_module_structure.md)

---

## 10. Implementation Roadmap

| Sprint | Focus | Deliverables |
|--------|-------|-------------|
| 1 | Foundation | Types, config, database, schema init, error classes |
| 2 | Data Layer | All 6 repositories with unit tests |
| 3 | Core Loop | Conversation service, prompt builder, Claude integration |
| 4 | Memory Intelligence | Memory extraction, retrieval, relevance scoring |
| 5 | Emotional Intelligence | Emotion detection, adaptive responses |
| 6 | Hardening | Edge cases, degraded mode, sensitive data filtering |
| 7 | Integration Testing | E2E tests, performance validation |

---

## Phase Document Index

| Phase | Document | Description |
|-------|----------|-------------|
| 1 | [phase_1_requirements.md](phase_1_requirements.md) | Functional & non-functional requirements |
| 2 | [phase_2_database_schema.md](phase_2_database_schema.md) | SQL DDL, ER diagram, indexes |
| 3 | [phase_3_domain_models.md](phase_3_domain_models.md) | TypeScript interfaces & types |
| 4 | [phase_4_conversation_flow.md](phase_4_conversation_flow.md) | Main loop & LLM interaction pseudocode |
| 5 | [phase_5_memory_management.md](phase_5_memory_management.md) | Memory CRUD, extraction, scoring pseudocode |
| 6 | [phase_6_tdd_anchors.md](phase_6_tdd_anchors.md) | 89 test scenarios across all modules |
| 7 | [phase_7_edge_cases.md](phase_7_edge_cases.md) | 41 edge cases, error hierarchy, degraded mode |
| 8 | [phase_8_module_structure.md](phase_8_module_structure.md) | File tree, dependencies, line budgets |
