# Phase 8 — Module Structure & File Organization

## 8.1 Overview

The project follows a layered architecture separating concerns into configuration, data access (repositories), business logic (services), utilities, and type definitions. Each file remains under 500 lines.

---

## 8.2 Directory Tree

```
myagent/
├── docs/                              # Specification & design documents
│   ├── specification.md               # Master specification index
│   ├── phase_1_requirements.md
│   ├── phase_2_database_schema.md
│   ├── phase_3_domain_models.md
│   ├── phase_4_conversation_flow.md
│   ├── phase_5_memory_management.md
│   ├── phase_6_tdd_anchors.md
│   ├── phase_7_edge_cases.md
│   └── phase_8_module_structure.md
│
├── src/                               # Source code
│   ├── index.ts                       # Entry point — main()
│   ├── config.ts                      # Configuration loading & validation
│   ├── database.ts                    # AgentDB connection & schema init
│   │
│   ├── types/                         # TypeScript type definitions
│   │   ├── index.ts                   # Re-exports all types
│   │   ├── entities.ts                # User, Session, Message, Memory, etc.
│   │   ├── enums.ts                   # MemoryCategory, EmotionType, etc.
│   │   ├── dto.ts                     # ConversationContext, ExtractedMemory, etc.
│   │   └── config.ts                  # AgentConfig interface
│   │
│   ├── repositories/                  # Data access layer (CRUD)
│   │   ├── index.ts                   # Re-exports all repositories
│   │   ├── userRepository.ts          # User CRUD operations
│   │   ├── sessionRepository.ts       # Session CRUD operations
│   │   ├── messageRepository.ts       # Message CRUD operations
│   │   ├── memoryRepository.ts        # Memory CRUD operations
│   │   ├── preferenceRepository.ts    # UserPreference CRUD operations
│   │   └── emotionalStateRepository.ts # EmotionalState CRUD operations
│   │
│   ├── services/                      # Business logic layer
│   │   ├── index.ts                   # Re-exports all services
│   │   ├── conversationService.ts     # Main conversation loop & context building
│   │   ├── memoryExtraction.ts        # LLM-powered memory extraction
│   │   ├── memoryRetrieval.ts         # Relevance search & scoring
│   │   ├── emotionDetection.ts        # Emotional state detection
│   │   ├── promptBuilder.ts           # System prompt & LLM message assembly
│   │   └── sessionManager.ts          # Session lifecycle (create, end, summary)
│   │
│   ├── utils/                         # Shared utilities
│   │   ├── index.ts                   # Re-exports all utils
│   │   ├── validation.ts              # Input validation functions
│   │   ├── logger.ts                  # Structured logging
│   │   ├── errors.ts                  # Custom error classes
│   │   ├── retry.ts                   # Retry with backoff utility
│   │   ├── sanitizer.ts              # Sensitive data filtering
│   │   └── mappers.ts                 # DB row → entity mappers
│   │
│   └── clients/                       # External service clients
│       ├── anthropicClient.ts         # Claude API wrapper
│       └── agentDbClient.ts           # AgentDB wrapper
│
├── tests/                             # Test files (mirrors src/ structure)
│   ├── unit/
│   │   ├── config.test.ts
│   │   ├── validation.test.ts
│   │   ├── mappers.test.ts
│   │   ├── errors.test.ts
│   │   ├── retry.test.ts
│   │   ├── sanitizer.test.ts
│   │   ├── relevanceScoring.test.ts
│   │   ├── promptBuilder.test.ts
│   │   └── repositories/
│   │       ├── userRepository.test.ts
│   │       ├── sessionRepository.test.ts
│   │       ├── messageRepository.test.ts
│   │       └── memoryRepository.test.ts
│   │
│   ├── integration/
│   │   ├── database.test.ts
│   │   ├── memoryExtraction.test.ts
│   │   ├── emotionDetection.test.ts
│   │   ├── conversationService.test.ts
│   │   └── sessionManager.test.ts
│   │
│   └── e2e/
│       ├── newUserFlow.test.ts
│       ├── returningUserFlow.test.ts
│       └── memoryContradiction.test.ts
│
├── .env.example                       # Template for environment variables
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

---

## 8.3 Module Responsibilities

### 8.3.1 Entry Point (`src/index.ts`)
- Load configuration via `config.ts`
- Initialize database connection via `database.ts`
- Initialize schema
- Start conversation loop via `conversationService.ts`
- Handle top-level errors and graceful shutdown

**Estimated size:** ~60 lines

### 8.3.2 Configuration (`src/config.ts`)
- Load and validate all environment variables
- Apply defaults for optional values
- Export typed `AgentConfig` object
- No side effects — pure function

**Estimated size:** ~80 lines

### 8.3.3 Database (`src/database.ts`)
- Create AgentDB `DatabaseService` instance
- Establish connection with retry logic
- Execute schema DDL statements
- Export connection for repository use

**Estimated size:** ~120 lines

### 8.3.4 Types (`src/types/`)
- Pure type definitions — no runtime code
- Re-exported through barrel `index.ts`

**Estimated size:** ~40 lines per file, ~160 total

### 8.3.5 Repositories (`src/repositories/`)
Each repository provides:
- `create(db, data)` — Insert new row
- `findById(db, id)` — Single lookup
- `findByUserId(db, userId)` — User-scoped query
- `update(db, id, data)` — Partial update
- Module-specific queries (e.g., `findRecent`, `findSimilar`, `invalidate`)

**Estimated size:** ~80–120 lines per file, ~600 total

### 8.3.6 Services (`src/services/`)
Business logic orchestrating repositories and external clients:

| Service | Primary Responsibility |
|---------|----------------------|
| `conversationService.ts` | Main loop, context building, user I/O |
| `memoryExtraction.ts` | LLM-powered fact extraction from messages |
| `memoryRetrieval.ts` | Keyword search, relevance scoring |
| `emotionDetection.ts` | LLM-powered emotion analysis |
| `promptBuilder.ts` | System prompt and LLM message assembly |
| `sessionManager.ts` | Session create/end/summary lifecycle |

**Estimated size:** ~80–150 lines per file, ~600 total

### 8.3.7 Utilities (`src/utils/`)

| Utility | Purpose |
|---------|---------|
| `validation.ts` | Input sanitization and validation |
| `logger.ts` | Structured logging with levels |
| `errors.ts` | Custom error class hierarchy |
| `retry.ts` | Generic retry-with-backoff wrapper |
| `sanitizer.ts` | Sensitive data detection and filtering |
| `mappers.ts` | DB row to TypeScript entity converters |

**Estimated size:** ~40–80 lines per file, ~360 total

### 8.3.8 Clients (`src/clients/`)

| Client | Purpose |
|--------|---------|
| `anthropicClient.ts` | Wraps Claude SDK, handles retries and errors |
| `agentDbClient.ts` | Wraps AgentDB SDK, connection management |

**Estimated size:** ~60–100 lines per file, ~160 total

---

## 8.4 Dependency Graph

```
index.ts
  ├── config.ts
  ├── database.ts
  │     └── clients/agentDbClient.ts
  └── services/conversationService.ts
        ├── services/promptBuilder.ts
        ├── services/memoryExtraction.ts
        │     └── clients/anthropicClient.ts
        ├── services/memoryRetrieval.ts
        ├── services/emotionDetection.ts
        │     └── clients/anthropicClient.ts
        ├── services/sessionManager.ts
        ├── repositories/*
        └── utils/*
```

---

## 8.5 Environment Variables (`.env.example`)

```env
# Required
ANTHROPIC_API_KEY=your_anthropic_api_key_here
AGENTDB_API_KEY=your_agentdb_api_key_here
AGENTDB_API_URL=https://api.agentdb.dev

# Optional (with defaults)
DB_NAME=friend_agent_db
MAX_CONTEXT_MESSAGES=50
MAX_RELEVANT_MEMORIES=20
SESSION_TIMEOUT_MINUTES=30
LOG_LEVEL=info
```

---

## 8.6 Package Dependencies

```json
{
  "dependencies": {
    "@anthropic-ai/sdk": "latest",
    "@agentdb/sdk": "latest",
    "dotenv": "^16.0.0",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vitest": "^1.0.0",
    "@types/node": "^20.0.0",
    "@types/uuid": "^9.0.0"
  }
}
```

---

## 8.7 Line Count Budget

| Area | Files | Est. Lines | Max Lines |
|------|-------|-----------|-----------|
| Entry + Config + DB | 3 | ~260 | 500 each |
| Types | 4+1 barrel | ~160 | 500 each |
| Repositories | 6+1 barrel | ~600 | 500 each |
| Services | 6+1 barrel | ~600 | 500 each |
| Utilities | 6+1 barrel | ~360 | 500 each |
| Clients | 2 | ~160 | 500 each |
| **Total src/** | **~30 files** | **~2,140** | — |
| Tests | ~16 files | ~1,200 | 500 each |
| **Grand Total** | **~46 files** | **~3,340** | — |
