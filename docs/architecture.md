# 🏗️ Architecture — Persistent Memory Friend Agent

> **Version:** 1.0.0  
> **Date:** 2026-02-22  
> **Status:** Architecture Complete — Ready for Implementation  
> **Spec Reference:** [specification.md](specification.md)

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Layered Architecture](#2-layered-architecture)
3. [Component Diagrams](#3-component-diagrams)
4. [Data Flow](#4-data-flow)
5. [Service Boundaries](#5-service-boundaries)
6. [AgentDB Integration Strategy](#6-agentdb-integration-strategy)
7. [Claude SDK Integration Strategy](#7-claude-sdk-integration-strategy)
8. [Dependency Graph](#8-dependency-graph)
9. [Configuration Management](#9-configuration-management)
10. [Scalability & Extensibility](#10-scalability--extensibility)

---

## 1. System Overview

The Persistent Memory Friend Agent is a CLI-based conversational AI that maintains long-term user memory via AgentDB and generates empathetic responses via Claude SDK. The system follows a **layered, modular architecture** with strict separation of concerns.

### 1.1 High-Level Architecture Diagram

```mermaid
graph TB
    subgraph External["☁️ External Services"]
        CLAUDE["Claude API<br/>@anthropic-ai/sdk"]
        AGENTDB["AgentDB Cloud<br/>@agentdb/sdk<br/>(SQLite)"]
    end

    subgraph Agent["🤖 Friend Agent (Node.js / TypeScript)"]
        CLI["CLI / REPL<br/>Entry Point"]
        AGENT_LAYER["Agent Layer<br/>Conversation Orchestration"]
        SERVICE_LAYER["Service Layer<br/>Business Logic"]
        REPO_LAYER["Repository Layer<br/>Data Access (CRUD)"]
        TYPES["Types & Models"]
        UTILS["Utilities<br/>Validation · Logger · Errors · Retry"]
    end

    USER((👤 User)) -->|stdin| CLI
    CLI -->|text| AGENT_LAYER
    AGENT_LAYER -->|orchestrates| SERVICE_LAYER
    SERVICE_LAYER -->|CRUD ops| REPO_LAYER
    REPO_LAYER -->|SQL queries| AGENTDB
    SERVICE_LAYER -->|LLM calls| CLAUDE
    AGENT_LAYER -->|stdout| USER
    TYPES -.->|type contracts| SERVICE_LAYER
    TYPES -.->|type contracts| REPO_LAYER
    UTILS -.->|cross-cutting| SERVICE_LAYER
    UTILS -.->|cross-cutting| REPO_LAYER

    style External fill:#e8f4fd,stroke:#2196F3
    style Agent fill:#fff3e0,stroke:#FF9800
    style USER fill:#c8e6c9,stroke:#4CAF50
```

### 1.2 Key Architectural Decisions

| Decision | Rationale |
|----------|-----------|
| Layered architecture | Clear separation of I/O, business logic, and data access |
| Repository pattern | Testable data access, swappable storage backend |
| Async memory extraction | Non-blocking — conversation doesn't wait for extraction |
| Degraded mode | Resilience — conversation continues when DB is unavailable |
| LLM for extraction | Leverages Claude's NLU for accurate fact/emotion detection |
| UUIDs for all IDs | Globally unique, no auto-increment dependency |
| ISO 8601 timestamps | Timezone-safe, sortable string representation |
| < 500 lines per file | Maintainability and reviewability constraint |

---

## 2. Layered Architecture

The system is organized into **6 distinct layers**, each with a single responsibility. Dependencies flow **downward only** — upper layers depend on lower layers, never the reverse.

### 2.1 Layer Diagram

```mermaid
graph TD
    L1["<b>Layer 1: Entry Point</b><br/>src/index.ts<br/>─────────────────<br/>• Bootstrap & initialization<br/>• Top-level error handling<br/>• Graceful shutdown"]
    L2["<b>Layer 2: Agent Layer</b><br/>src/services/conversationService.ts<br/>─────────────────<br/>• Main REPL loop<br/>• User I/O orchestration<br/>• Context assembly"]
    L3["<b>Layer 3: Service Layer</b><br/>src/services/*<br/>─────────────────<br/>• memoryExtraction — LLM fact extraction<br/>• memoryRetrieval — relevance search & scoring<br/>• emotionDetection — emotional state analysis<br/>• promptBuilder — system prompt assembly<br/>• sessionManager — session lifecycle"]
    L4["<b>Layer 4: Repository Layer</b><br/>src/repositories/*<br/>─────────────────<br/>• userRepository<br/>• sessionRepository<br/>• messageRepository<br/>• memoryRepository<br/>• preferenceRepository<br/>• emotionalStateRepository"]
    L5["<b>Layer 5: Client Layer</b><br/>src/clients/*<br/>─────────────────<br/>• anthropicClient — Claude API wrapper<br/>• agentDbClient — AgentDB wrapper"]
    L6["<b>Layer 6: Foundation</b><br/>src/types/* · src/utils/*<br/>─────────────────<br/>• Type definitions (entities, enums, DTOs, config)<br/>• Validation, logging, errors, retry, sanitizer, mappers"]

    L1 --> L2
    L2 --> L3
    L3 --> L4
    L3 --> L5
    L4 --> L5
    L1 -.-> L6
    L2 -.-> L6
    L3 -.-> L6
    L4 -.-> L6
    L5 -.-> L6

    style L1 fill:#ffcdd2,stroke:#c62828
    style L2 fill:#f8bbd0,stroke:#ad1457
    style L3 fill:#e1bee7,stroke:#6a1b9a
    style L4 fill:#c5cae9,stroke:#283593
    style L5 fill:#b3e5fc,stroke:#01579b
    style L6 fill:#c8e6c9,stroke:#1b5e20
```

### 2.2 Layer Responsibilities

| Layer | Files | Responsibility | May Call |
|-------|-------|----------------|----------|
| **Entry Point** | `src/index.ts`, `src/config.ts`, `src/database.ts` | Bootstrap, config, DB init, shutdown | Agent, Foundation |
| **Agent** | `src/services/conversationService.ts` | REPL loop, I/O, orchestration | Service, Foundation |
| **Service** | `src/services/*` (6 files) | Business logic, LLM interaction | Repository, Client, Foundation |
| **Repository** | `src/repositories/*` (6 files) | SQL CRUD, row mapping | Client, Foundation |
| **Client** | `src/clients/*` (2 files) | SDK wrappers, connection mgmt | Foundation |
| **Foundation** | `src/types/*`, `src/utils/*` | Types, validation, logging, errors | Nothing (leaf layer) |

---

## 3. Component Diagrams

### 3.1 Entry Point Components

```mermaid
graph LR
    subgraph EntryPoint["src/index.ts"]
        MAIN["main()"]
        SHUTDOWN["gracefulShutdown()"]
    end

    subgraph Config["src/config.ts"]
        LOAD_CFG["loadConfig()"]
        VALIDATE_CFG["validateConfig()"]
    end

    subgraph Database["src/database.ts"]
        INIT_DB["initializeDatabase()"]
        INIT_SCHEMA["initializeSchema()"]
        SCHEMA_DDL["SCHEMA_DDL<br/>(6 tables + indexes)"]
    end

    MAIN --> LOAD_CFG
    LOAD_CFG --> VALIDATE_CFG
    MAIN --> INIT_DB
    INIT_DB --> INIT_SCHEMA
    INIT_SCHEMA --> SCHEMA_DDL
    MAIN --> SHUTDOWN

    style EntryPoint fill:#ffcdd2,stroke:#c62828
    style Config fill:#fff9c4,stroke:#f9a825
    style Database fill:#b3e5fc,stroke:#01579b
```

### 3.2 Service Layer Components

```mermaid
graph TB
    subgraph Services["src/services/"]
        CS["conversationService.ts<br/>──────────<br/>• startConversationLoop()<br/>• buildConversationContext()<br/>• handleUserMessage()"]
        ME["memoryExtraction.ts<br/>──────────<br/>• extractAndSaveMemories()<br/>• extractMemoriesWithLLM()<br/>• isContradiction()"]
        MR["memoryRetrieval.ts<br/>──────────<br/>• findRelevantMemories()<br/>• calculateRelevanceScore()<br/>• extractKeywords()"]
        ED["emotionDetection.ts<br/>──────────<br/>• detectAndSaveEmotion()<br/>• detectEmotionWithLLM()"]
        PB["promptBuilder.ts<br/>──────────<br/>• buildSystemPrompt()<br/>• buildLLMMessages()"]
        SM["sessionManager.ts<br/>──────────<br/>• createSession()<br/>• endSession()<br/>• generateSessionSummary()"]
    end

    CS --> ME
    CS --> MR
    CS --> ED
    CS --> PB
    CS --> SM

    style Services fill:#e1bee7,stroke:#6a1b9a
```

### 3.3 Repository Layer Components

```mermaid
graph TB
    subgraph Repos["src/repositories/"]
        UR["userRepository.ts<br/>──────────<br/>• findOrCreate()<br/>• findById()<br/>• update()"]
        SR["sessionRepository.ts<br/>──────────<br/>• create()<br/>• findById()<br/>• update()<br/>• incrementMessageCount()"]
        MSR["messageRepository.ts<br/>──────────<br/>• create()<br/>• findRecent()<br/>• findBySessionId()"]
        MER["memoryRepository.ts<br/>──────────<br/>• create()<br/>• findSimilar()<br/>• findRelevant()<br/>• invalidate()<br/>• updateConfidence()<br/>• markRecalled()"]
        PR["preferenceRepository.ts<br/>──────────<br/>• findByUserId()<br/>• upsert()"]
        ESR["emotionalStateRepository.ts<br/>──────────<br/>• create()<br/>• findLatest()"]
    end

    subgraph Tables["AgentDB Tables"]
        T1["users"]
        T2["sessions"]
        T3["messages"]
        T4["memories"]
        T5["user_preferences"]
        T6["emotional_states"]
    end

    UR --> T1
    SR --> T2
    MSR --> T3
    MER --> T4
    PR --> T5
    ESR --> T6

    style Repos fill:#c5cae9,stroke:#283593
    style Tables fill:#b3e5fc,stroke:#01579b
```

### 3.4 Utility & Type Components

```mermaid
graph LR
    subgraph Types["src/types/"]
        TE["entities.ts<br/>User, Session, Message,<br/>Memory, UserPreference,<br/>EmotionalState"]
        TEN["enums.ts<br/>MemoryCategory, EmotionType,<br/>MessageRole, SessionStatus"]
        TD["dto.ts<br/>ConversationContext,<br/>ExtractedMemory, DbRow,<br/>RowMapper"]
        TC["config.ts<br/>AgentConfig"]
    end

    subgraph Utils["src/utils/"]
        UV["validation.ts"]
        UL["logger.ts"]
        UE["errors.ts"]
        UR2["retry.ts"]
        US["sanitizer.ts"]
        UM["mappers.ts"]
    end

    style Types fill:#c8e6c9,stroke:#1b5e20
    style Utils fill:#fff9c4,stroke:#f9a825
```

---

## 4. Data Flow

### 4.1 Message Processing — End-to-End Flow

This diagram traces a single user message from stdin to memory persistence:

```mermaid
sequenceDiagram
    actor User
    participant CLI as index.ts
    participant CS as conversationService
    participant PB as promptBuilder
    participant MR as memoryRetrieval
    participant AC as anthropicClient
    participant MSG as messageRepository
    participant ME as memoryExtraction
    participant ED as emotionDetection
    participant DB as AgentDB

    User->>CLI: Types message (stdin)
    CLI->>CS: handleUserMessage(input)
    
    Note over CS: Step 1: Validate input
    CS->>CS: validateUserInput(input)
    
    Note over CS: Step 2: Save user message
    CS->>MSG: create(userMessage)
    MSG->>DB: INSERT INTO messages
    DB-->>MSG: OK
    
    Note over CS: Step 3: Build context
    CS->>MR: findRelevantMemories(userId, input)
    MR->>DB: SELECT FROM memories WHERE...
    DB-->>MR: Memory[]
    MR-->>CS: rankedMemories
    
    CS->>PB: buildLLMMessages(systemPrompt, context)
    PB-->>CS: LLMMessage[]
    
    Note over CS: Step 4: Call Claude
    CS->>AC: messages.create(messages)
    AC-->>CS: response.text
    
    Note over CS: Step 5: Save assistant message
    CS->>MSG: create(assistantMessage)
    MSG->>DB: INSERT INTO messages
    DB-->>MSG: OK
    
    Note over CS: Step 6: Async tasks (non-blocking)
    par Memory Extraction
        CS->>ME: extractAndSaveMemories(...)
        ME->>AC: Extract facts (LLM call)
        AC-->>ME: ExtractedMemory[]
        ME->>DB: INSERT INTO memories
    and Emotion Detection
        CS->>ED: detectAndSaveEmotion(...)
        ED->>AC: Detect emotion (LLM call)
        AC-->>ED: {emotion, intensity}
        ED->>DB: INSERT INTO emotional_states
    end
    
    CS-->>CLI: agentResponse.text
    CLI-->>User: Display response (stdout)
```

### 4.2 Session Lifecycle Flow

```mermaid
stateDiagram-v2
    [*] --> Identify: User starts application
    Identify --> LoadProfile: promptForUserId()
    LoadProfile --> CreateSession: userRepository.findOrCreate()
    CreateSession --> ConversationLoop: sessionRepository.create()
    
    ConversationLoop --> ProcessMessage: User types message
    ProcessMessage --> ConversationLoop: Display response
    
    ConversationLoop --> EndSession: User types "quit"/"exit"/"bye"
    EndSession --> GenerateSummary: Fetch session messages
    GenerateSummary --> UpdateStats: LLM generates summary
    UpdateStats --> [*]: Update user lastSeenAt & totalSessions
    
    ProcessMessage --> ProcessMessage: Extract memories (async)
    ProcessMessage --> ProcessMessage: Detect emotion (async)
```

### 4.3 Memory Extraction Pipeline

```mermaid
flowchart TD
    A["User message received"] --> B{"message.length >= 10?"}
    B -->|No| Z["Skip extraction"]
    B -->|Yes| C["Call Claude: extractMemoriesWithLLM()"]
    C --> D{"Valid JSON array?"}
    D -->|No| Z
    D -->|Yes| E["Validate each ExtractedMemory"]
    E --> F{"containsSensitiveData()?"}
    F -->|Yes| Z
    F -->|No| G["For each memory:"]
    G --> H["findSimilar(userId, category, content)"]
    H --> I{"Existing memory found?"}
    I -->|No| J["💾 Save as new memory"]
    I -->|Yes| K{"isContradiction()?"}
    K -->|Yes| L["❌ Invalidate old + 💾 Save new"]
    K -->|No| M["📈 Boost confidence (+0.1)"]

    style J fill:#c8e6c9,stroke:#2e7d32
    style L fill:#ffcdd2,stroke:#c62828
    style M fill:#fff9c4,stroke:#f9a825
    style Z fill:#e0e0e0,stroke:#757575
```

### 4.4 Memory Relevance Scoring

```mermaid
flowchart LR
    subgraph Input
        Q["Current user input"]
    end

    subgraph Search["Parallel Search"]
        S1["Keyword LIKE search<br/>on memories.content"]
        S2["Recent high-confidence<br/>memories (conf >= 0.7)"]
    end

    subgraph Scoring["Score Calculation"]
        W1["Keyword Match<br/>weight: 40%"]
        W2["Recency<br/>weight: 30%"]
        W3["Confidence<br/>weight: 20%"]
        W4["Recall Frequency<br/>weight: 10%"]
    end

    subgraph Output
        R["Top-N ranked<br/>Memory[]"]
    end

    Q --> S1
    Q --> S2
    S1 --> W1
    S2 --> W1
    W1 --> R
    W2 --> R
    W3 --> R
    W4 --> R
```

---

## 5. Service Boundaries

Each service exposes a minimal public API. Internal helpers are not exported.

### 5.1 Service Interface Map

```mermaid
classDiagram
    class ConversationService {
        +startConversationLoop(config, dbConnection) void
        -buildConversationContext(db, user, session, input, config) ConversationContext
        -handleUserMessage(input) string
        -promptForUserId() string
        -readUserInput() string
    }

    class MemoryExtraction {
        +extractAndSaveMemories(db, config, userId, userMsg, agentResp) void
        -extractMemoriesWithLLM(config, userText, assistantText) ExtractedMemory[]
        -isContradiction(existing, extracted) boolean
    }

    class MemoryRetrieval {
        +findRelevantMemories(db, userId, input, maxResults) Memory[]
        -calculateRelevanceScore(memory, keywords) number
        -extractKeywords(text) string[]
    }

    class EmotionDetection {
        +detectAndSaveEmotion(db, config, userId, sessionId, userMsg) void
        -detectEmotionWithLLM(config, userText) EmotionResult|null
    }

    class PromptBuilder {
        +buildSystemPrompt(user, preferences) string
        +buildLLMMessages(systemPrompt, context) LLMMessage[]
    }

    class SessionManager {
        +createSession(db, userId) Session
        +endSession(db, session, user) void
        -generateSessionSummary(messages) string
    }

    ConversationService --> MemoryExtraction
    ConversationService --> MemoryRetrieval
    ConversationService --> EmotionDetection
    ConversationService --> PromptBuilder
    ConversationService --> SessionManager
```

### 5.2 Repository Interface Map

```mermaid
classDiagram
    class UserRepository {
        +findOrCreate(db, userId) User
        +findById(db, id) User|null
        +update(db, id, data) void
    }

    class SessionRepository {
        +create(db, userId) Session
        +findById(db, id) Session|null
        +update(db, id, data) void
        +incrementMessageCount(db, sessionId) void
    }

    class MessageRepository {
        +create(db, data) Message
        +findRecent(db, sessionId, limit) Message[]
        +findBySessionId(db, sessionId) Message[]
    }

    class MemoryRepository {
        +create(db, data) Memory
        +findById(db, id) Memory|null
        +findByUserId(db, userId, activeOnly) Memory[]
        +findSimilar(db, userId, category, content) Memory|null
        +findRelevant(db, userId, input, maxResults) Memory[]
        +invalidate(db, memoryId) void
        +updateConfidence(db, memoryId, confidence) void
        +markRecalled(db, memoryId) void
    }

    class PreferenceRepository {
        +findByUserId(db, userId) UserPreference[]
        +upsert(db, userId, key, value) void
    }

    class EmotionalStateRepository {
        +create(db, data) EmotionalState
        +findLatest(db, userId, sessionId) EmotionalState|null
    }
```

### 5.3 Client Interface Map

| Client | Method | Purpose |
|--------|--------|---------|
| `AnthropicClient` | `createMessage(messages, maxTokens)` | Send messages to Claude, return response text |
| `AnthropicClient` | `createExtraction(prompt, maxTokens)` | Lightweight LLM call for memory/emotion extraction |
| `AgentDbClient` | `connect(config)` | Establish DB connection with retry |
| `AgentDbClient` | `execute(sql, params)` | Execute parameterized SQL query |
| `AgentDbClient` | `disconnect()` | Close DB connection cleanly |

---

## 6. AgentDB Integration Strategy

### 6.1 Connection Architecture

```mermaid
flowchart TD
    A["Application Start"] --> B["loadConfig()"]
    B --> C["agentDbClient.connect(config)"]
    C --> D{"Connection OK?"}
    D -->|Yes| E["initializeSchema(connection)"]
    D -->|No| F["Retry with exponential backoff"]
    F --> G{"Retry count < 3?"}
    G -->|Yes| C
    G -->|No| H["🛑 Throw DatabaseConnectionError"]
    E --> I["✅ Ready for queries"]
    I --> J["Pass connection to repositories"]

    subgraph DegradedMode["Degraded Mode (runtime)"]
        K["Query fails mid-session"] --> L["Log error, enable degraded flag"]
        L --> M["Queue writes in memory"]
        M --> N["Continue conversation without DB"]
        N --> O{"Reconnect attempt"}
        O -->|Success| P["Flush queued operations"]
        O -->|Fail| N
    end

    style DegradedMode fill:#fff3e0,stroke:#e65100
```

### 6.2 Connection Parameters

| Parameter | Source | Default |
|-----------|--------|---------|
| `apiUrl` | `AGENTDB_API_URL` env var | — (required) |
| `apiKey` | `AGENTDB_API_KEY` env var | — (required) |
| `databaseName` | `DB_NAME` env var | `"friend_agent_db"` |
| `engine` | Hardcoded | `"sqlite"` |
| `token` | `crypto.randomUUID()` | Auto-generated per session |
| `secure` | Hardcoded | `true` |

### 6.3 Retry Strategy

| Scenario | Max Retries | Backoff | Fallback |
|----------|-------------|---------|----------|
| Initial connection | 3 | Exponential (1s, 2s, 4s) | Throw `DatabaseConnectionError` |
| Query failure | 1 | None | Log + skip operation |
| Schema init failure | 1 | None | Throw `SchemaError` |
| Mid-session disconnect | 3 | Exponential (2s, 4s, 8s) | Enter degraded mode |

### 6.4 Query Pattern

All repository methods follow a consistent pattern:

```
PATTERN: Repository Query
  1. Receive `db` connection as first parameter (dependency injection)
  2. Build parameterized SQL (never string concatenation)
  3. Execute via `db.execute({ sql, params })`
  4. Map result rows via `mappers.ts` (snake_case → camelCase)
  5. Return typed entity or null
  6. Wrap in try/catch with `QueryError` on failure
```

### 6.5 Schema Management

- All DDL uses `CREATE TABLE IF NOT EXISTS` — idempotent execution
- 6 tables: `users`, `sessions`, `messages`, `memories`, `user_preferences`, `emotional_states`
- 10 indexes on foreign keys and frequently queried columns
- Future migrations via `schema_version` table (prepared, not yet active)
- Full DDL defined in [`phase_2_database_schema.md`](phase_2_database_schema.md)

---

## 7. Claude SDK Integration Strategy

### 7.1 LLM Call Architecture

The system makes **3 distinct types** of Claude API calls:

```mermaid
flowchart LR
    subgraph CallTypes["Claude API Call Types"]
        C1["🗣️ Conversation<br/>──────────<br/>Model: claude-sonnet-4-20250514<br/>Max tokens: 1024<br/>Retry: 2x with backoff<br/>Purpose: Main agent response"]
        C2["🧠 Memory Extraction<br/>──────────<br/>Model: claude-sonnet-4-20250514<br/>Max tokens: 512<br/>Retry: None<br/>Purpose: Extract facts as JSON"]
        C3["💭 Emotion Detection<br/>──────────<br/>Model: claude-sonnet-4-20250514<br/>Max tokens: 100<br/>Retry: None<br/>Purpose: Detect emotional state"]
    end

    subgraph Priority["Failure Impact"]
        P1["❌ Critical<br/>Show fallback message"]
        P2["⚠️ Non-critical<br/>Skip silently"]
        P3["⚠️ Non-critical<br/>Default to neutral"]
    end

    C1 --> P1
    C2 --> P2
    C3 --> P3

    style C1 fill:#ffcdd2,stroke:#c62828
    style C2 fill:#fff9c4,stroke:#f9a825
    style C3 fill:#c8e6c9,stroke:#2e7d32
```

### 7.2 AnthropicClient Wrapper

The `anthropicClient.ts` encapsulates all Claude SDK interactions:

```
CLASS AnthropicClient:
  CONSTRUCTOR(apiKey: string)
    → Creates Anthropic SDK instance
    → Validates API key is non-empty

  METHOD createMessage(messages: LLMMessage[], maxTokens: number) → string
    → Calls client.messages.create()
    → Extracts response.content[0].text
    → Handles RateLimitError with 5s wait + retry
    → Handles APITimeoutError with fallback
    → Throws LLMError on unrecoverable failure

  METHOD createExtraction(prompt: string, maxTokens: number) → string
    → Lightweight call for JSON extraction
    → No retry on failure (non-critical)
    → Returns raw text for caller to parse
```

### 7.3 System Prompt Strategy

The system prompt is constructed in layers:

| Layer | Content | Source |
|-------|---------|--------|
| **Personality** | Warm, friendly AI companion traits | Static template in `promptBuilder.ts` |
| **Memory Instructions** | How to reference and note memories | Static template |
| **Conversation Style** | Language, length, tone guidelines | Static template |
| **User Info** | User name (if known) | `User.name` from DB |
| **User Preferences** | Key-value preference list | `UserPreference[]` from DB |
| **Memory Context** | Relevant recalled memories | `Memory[]` from retrieval |
| **Emotional Context** | Current detected emotion | `EmotionalState` from DB |
| **Conversation History** | Recent messages | `Message[]` from DB |

### 7.4 Message Assembly Order

```
LLMMessage[] construction order:
  1. System prompt (personality + user info + preferences)
  2. Memory context injection (recalled facts)
  3. Emotional context injection (current emotion)
  4. Conversation history (recent N messages, chronological)
```

### 7.5 Token Management

| Constraint | Strategy |
|------------|----------|
| Context window limit | Limit to `maxContextMessages` (default: 50) recent messages |
| Memory context | Limit to `maxRelevantMemories` (default: 20) memories |
| Response length | `max_tokens: 1024` for conversation, `512` for extraction |
| Overflow | Truncate oldest messages first, keep system prompt intact |

---

## 8. Dependency Graph

### 8.1 Module Dependency Diagram

```mermaid
graph TD
    INDEX["src/index.ts"] --> CONFIG["src/config.ts"]
    INDEX --> DATABASE["src/database.ts"]
    INDEX --> CS["services/conversationService.ts"]

    DATABASE --> ADBC["clients/agentDbClient.ts"]
    DATABASE --> RETRY["utils/retry.ts"]

    CS --> PB["services/promptBuilder.ts"]
    CS --> ME["services/memoryExtraction.ts"]
    CS --> MR["services/memoryRetrieval.ts"]
    CS --> ED["services/emotionDetection.ts"]
    CS --> SM["services/sessionManager.ts"]
    CS --> VALID["utils/validation.ts"]

    CS --> USER_REPO["repos/userRepository.ts"]
    CS --> SESS_REPO["repos/sessionRepository.ts"]
    CS --> MSG_REPO["repos/messageRepository.ts"]
    CS --> PREF_REPO["repos/preferenceRepository.ts"]

    ME --> MEM_REPO["repos/memoryRepository.ts"]
    ME --> AC["clients/anthropicClient.ts"]
    ME --> SANITIZER["utils/sanitizer.ts"]

    MR --> MEM_REPO
    MR --> MAPPERS["utils/mappers.ts"]

    ED --> ES_REPO["repos/emotionalStateRepository.ts"]
    ED --> AC

    SM --> SESS_REPO
    SM --> MSG_REPO
    SM --> USER_REPO
    SM --> AC

    USER_REPO --> MAPPERS
    SESS_REPO --> MAPPERS
    MSG_REPO --> MAPPERS
    MEM_REPO --> MAPPERS
    PREF_REPO --> MAPPERS
    ES_REPO --> MAPPERS

    AC --> RETRY
    ADBC --> RETRY

    subgraph Foundation["Foundation Layer (no outgoing deps)"]
        TYPES["types/*"]
        ERRORS["utils/errors.ts"]
        LOGGER["utils/logger.ts"]
    end

    CONFIG --> ERRORS
    DATABASE --> ERRORS
    DATABASE --> LOGGER
    CS --> LOGGER
    ME --> LOGGER
    ED --> LOGGER
    AC --> ERRORS
    AC --> LOGGER
    ADBC --> ERRORS
    ADBC --> LOGGER

    style Foundation fill:#c8e6c9,stroke:#1b5e20
    style INDEX fill:#ffcdd2,stroke:#c62828
```

### 8.2 Dependency Rules

| Rule | Description |
|------|-------------|
| **No circular deps** | All dependencies form a DAG (directed acyclic graph) |
| **Types are leaf** | `src/types/*` has zero imports from other project modules |
| **Utils are leaf** | `src/utils/*` only imports from `src/types/*` |
| **Repos → Clients only** | Repositories access DB only through `agentDbClient` |
| **Services → Repos + Clients** | Services orchestrate repos and clients |
| **Entry → Services only** | `index.ts` calls services, never repos directly |
| **DB connection is injected** | Repositories receive `connection` as parameter, not imported |

### 8.3 External Dependencies

```
Production:
  @anthropic-ai/sdk  — Claude API client
  @agentdb/sdk       — AgentDB database client
  dotenv             — Environment variable loading
  uuid               — UUID generation for entity IDs

Development:
  typescript         — Type checking and compilation
  vitest             — Test framework
  @types/node        — Node.js type definitions
  @types/uuid        — UUID type definitions
```

---

## 9. Configuration Management

### 9.1 Configuration Flow

```mermaid
flowchart LR
    ENV[".env file"] -->|dotenv/config| PROCESS["process.env"]
    PROCESS --> LOAD["loadConfig()"]
    LOAD --> VALIDATE["validateConfig()"]
    VALIDATE --> AGENTCONFIG["AgentConfig<br/>(typed, validated)"]
    AGENTCONFIG --> INDEX["index.ts"]
    AGENTCONFIG --> SERVICES["services/*"]
    AGENTCONFIG --> CLIENTS["clients/*"]

    style ENV fill:#fff9c4,stroke:#f9a825
    style AGENTCONFIG fill:#c8e6c9,stroke:#2e7d32
```

### 9.2 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | ✅ Yes | — | Claude API authentication key |
| `AGENTDB_API_KEY` | ✅ Yes | — | AgentDB authentication key |
| `AGENTDB_API_URL` | ✅ Yes | — | AgentDB API endpoint URL |
| `DB_NAME` | ❌ No | `"friend_agent_db"` | AgentDB database name |
| `MAX_CONTEXT_MESSAGES` | ❌ No | `50` | Max messages in LLM context window |
| `MAX_RELEVANT_MEMORIES` | ❌ No | `20` | Max memories to include in context |
| `SESSION_TIMEOUT_MINUTES` | ❌ No | `30` | Auto-end session after inactivity |
| `LOG_LEVEL` | ❌ No | `"info"` | Logging verbosity (debug/info/warn/error) |

### 9.3 Configuration Validation Rules

```
VALIDATION:
  1. Required env vars → must be non-empty strings → ConfigError on failure
  2. Numeric env vars → parsed with parseInt() → default value if NaN
  3. Negative numbers → treated as invalid → default value used
  4. Empty string "" → treated as missing for required vars
  5. No secrets in code → all sensitive values from process.env
  6. Config is immutable → frozen after creation (Object.freeze)
```

### 9.4 `.env.example` Template

```env
# ═══════════════════════════════════════
# Persistent Memory Friend Agent Config
# ═══════════════════════════════════════

# Required — API Keys (never commit actual values)
ANTHROPIC_API_KEY=your_anthropic_api_key_here
AGENTDB_API_KEY=your_agentdb_api_key_here
AGENTDB_API_URL=https://api.agentdb.dev

# Optional — Tuning Parameters
DB_NAME=friend_agent_db
MAX_CONTEXT_MESSAGES=50
MAX_RELEVANT_MEMORIES=20
SESSION_TIMEOUT_MINUTES=30
LOG_LEVEL=info
```

---

## 10. Scalability & Extensibility

### 10.1 Current Design Boundaries

| Dimension | Current Capacity | Bottleneck |
|-----------|-----------------|------------|
| Users | Unlimited (isolated by `user_id`) | AgentDB storage |
| Memories per user | 10,000+ with < 500ms retrieval | LIKE-based search |
| Messages per session | Unlimited (paginated) | Context window (50 msgs) |
| Concurrent sessions | 1 (CLI single-user) | Entry point design |
| LLM calls per message | 3 max (response + extraction + emotion) | API rate limits |

### 10.2 Extension Points

```mermaid
graph TB
    subgraph Current["Current System"]
        CLI_EP["CLI Entry Point"]
        SQLITE["SQLite (AgentDB)"]
        CLAUDE["Claude Sonnet"]
        KEYWORD["Keyword Search"]
    end

    subgraph Future["🔮 Future Extensions"]
        REST["REST/WebSocket API"]
        MULTI["Multi-user Server"]
        VECTOR["Vector Embedding Search"]
        TOOLS["Claude Tool Use"]
        EXPORT["Memory Export/Import"]
        MULTI_LLM["Multi-LLM Support"]
        PLUGINS["Plugin System"]
        ANALYTICS["Analytics Dashboard"]
    end

    CLI_EP -.->|replace| REST
    CLI_EP -.->|replace| MULTI
    KEYWORD -.->|upgrade| VECTOR
    CLAUDE -.->|extend| TOOLS
    SQLITE -.->|extend| EXPORT
    CLAUDE -.->|abstract| MULTI_LLM
    Current -.->|extend| PLUGINS
    Current -.->|extend| ANALYTICS

    style Current fill:#c8e6c9,stroke:#2e7d32
    style Future fill:#e1bee7,stroke:#6a1b9a
```

### 10.3 Extensibility Strategy

| Extension | How to Implement | Affected Modules |
|-----------|-----------------|------------------|
| **REST API** | Add Express/Fastify server alongside CLI in `index.ts`; `conversationService` remains unchanged | `src/index.ts` (new entry point) |
| **Multi-user** | Replace readline with HTTP handler; connection pool for AgentDB | `src/index.ts`, `src/database.ts` |
| **Vector search** | Add embedding generation in `memoryExtraction`; cosine similarity in `memoryRetrieval` | `services/memoryRetrieval.ts`, `clients/` |
| **Tool use** | Add Claude tool definitions; handle `tool_use` content blocks in `anthropicClient` | `clients/anthropicClient.ts`, `services/promptBuilder.ts` |
| **Export/Import** | Add `memoryExport.ts` service; JSON/CSV format | New service file |
| **Multi-LLM** | Abstract `AnthropicClient` behind `LLMClient` interface; add OpenAI/Gemini implementations | `src/clients/`, new interface |
| **Plugin system** | Define `AgentPlugin` interface with lifecycle hooks; load plugins dynamically | New `src/plugins/` directory |
| **Analytics** | Query session/memory statistics via new repository methods | New service + repository methods |

### 10.4 Design Patterns Supporting Extensibility

| Pattern | Where Used | Benefit |
|---------|-----------|---------|
| **Dependency Injection** | DB connection passed to all repos/services | Swappable backends, testable |
| **Repository Pattern** | All data access via repository interfaces | Storage-agnostic, mockable |
| **Strategy Pattern** | Relevance scoring algorithm | Swappable scoring algorithms |
| **Observer (async)** | Memory extraction & emotion detection | Non-blocking side effects |
| **Template Method** | System prompt construction | Customizable prompt layers |
| **Adapter** | Client wrappers around SDKs | SDK version changes isolated |

---

## Appendix A: Error Hierarchy

```mermaid
classDiagram
    class AppError {
        +string message
        +string code
        +Error? cause
    }
    class ConfigError {
        +string missingKey
    }
    class DatabaseError {
        +string query
    }
    class ConnectionError {
        +number retryCount
    }
    class QueryError {
        +string sql
    }
    class SchemaError {
        +string table
    }
    class ValidationError {
        +string field
        +string constraint
    }
    class LLMError {
        +number statusCode
    }
    class RateLimitError {
        +number retryAfter
    }
    class APITimeoutError {
        +number timeoutMs
    }
    class ParseError {
        +string rawResponse
    }
    class SessionError {
        +string sessionId
    }

    AppError <|-- ConfigError
    AppError <|-- DatabaseError
    AppError <|-- ValidationError
    AppError <|-- LLMError
    AppError <|-- SessionError
    DatabaseError <|-- ConnectionError
    DatabaseError <|-- QueryError
    DatabaseError <|-- SchemaError
    LLMError <|-- RateLimitError
    LLMError <|-- APITimeoutError
    LLMError <|-- ParseError
```

## Appendix B: Database ER Diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ MEMORIES : has
    USERS ||--o{ USER_PREFERENCES : has
    SESSIONS ||--o{ MESSAGES : contains
    SESSIONS ||--o{ EMOTIONAL_STATES : tracks

    USERS {
        text id PK
        text name
        text language
        text first_seen_at
        text last_seen_at
        int total_sessions
    }

    SESSIONS {
        text id PK
        text user_id FK
        text started_at
        text ended_at
        text summary
        int message_count
    }

    MESSAGES {
        text id PK
        text session_id FK
        text user_id FK
        text role
        text content
        text timestamp
    }

    MEMORIES {
        text id PK
        text user_id FK
        text category
        text content
        real confidence
        int is_active
        text learned_at
        int recall_count
    }

    USER_PREFERENCES {
        text id PK
        text user_id FK
        text key
        text value
    }

    EMOTIONAL_STATES {
        text id PK
        text user_id FK
        text session_id FK
        text emotion
        real intensity
        text detected_at
    }
```

## Appendix C: File Inventory

| File | Layer | Est. Lines | Responsibility |
|------|-------|-----------|----------------|
| `src/index.ts` | Entry | ~60 | Bootstrap, main(), shutdown |
| `src/config.ts` | Entry | ~80 | Config loading & validation |
| `src/database.ts` | Entry | ~120 | DB connection & schema init |
| `src/types/entities.ts` | Types | ~50 | Core entity interfaces |
| `src/types/enums.ts` | Types | ~20 | MemoryCategory, EmotionType, etc. |
| `src/types/dto.ts` | Types | ~40 | ConversationContext, ExtractedMemory |
| `src/types/config.ts` | Types | ~30 | AgentConfig interface |
| `src/types/index.ts` | Types | ~10 | Barrel re-exports |
| `src/repositories/userRepository.ts` | Repo | ~100 | User CRUD |
| `src/repositories/sessionRepository.ts` | Repo | ~100 | Session CRUD |
| `src/repositories/messageRepository.ts` | Repo | ~90 | Message CRUD |
| `src/repositories/memoryRepository.ts` | Repo | ~120 | Memory CRUD + search |
| `src/repositories/preferenceRepository.ts` | Repo | ~70 | Preference CRUD |
| `src/repositories/emotionalStateRepository.ts` | Repo | ~60 | EmotionalState CRUD |
| `src/repositories/index.ts` | Repo | ~10 | Barrel re-exports |
| `src/services/conversationService.ts` | Service | ~150 | Main loop & context |
| `src/services/memoryExtraction.ts` | Service | ~120 | LLM fact extraction |
| `src/services/memoryRetrieval.ts` | Service | ~100 | Relevance search & scoring |
| `src/services/emotionDetection.ts` | Service | ~80 | Emotion analysis |
| `src/services/promptBuilder.ts` | Service | ~80 | Prompt assembly |
| `src/services/sessionManager.ts` | Service | ~80 | Session lifecycle |
| `src/services/index.ts` | Service | ~10 | Barrel re-exports |
| `src/clients/anthropicClient.ts` | Client | ~100 | Claude SDK wrapper |
| `src/clients/agentDbClient.ts` | Client | ~80 | AgentDB SDK wrapper |
| `src/utils/validation.ts` | Util | ~60 | Input validation |
| `src/utils/logger.ts` | Util | ~50 | Structured logging |
| `src/utils/errors.ts` | Util | ~80 | Error class hierarchy |
| `src/utils/retry.ts` | Util | ~50 | Retry with backoff |
| `src/utils/sanitizer.ts` | Util | ~40 | Sensitive data filter |
| `src/utils/mappers.ts` | Util | ~60 | DB row → entity mappers |
| `src/utils/index.ts` | Util | ~10 | Barrel re-exports |
| **Total** | | **~2,140** | **31 files** |
