# Phase 7 — Edge Cases & Error Handling

## 7.1 Overview

This document catalogs all identified edge cases, failure modes, and error handling strategies. Each scenario includes the trigger condition, expected behavior, and recovery strategy.

---

## 7.2 Error Type Hierarchy

```
AppError (base)
├── ConfigError          — Missing or invalid configuration
├── DatabaseError        — AgentDB connection or query failures
│   ├── ConnectionError  — Cannot reach AgentDB
│   ├── QueryError       — SQL execution failure
│   └── SchemaError      — Schema initialization failure
├── ValidationError      — Invalid user input or data
├── LLMError             — Claude API failures
│   ├── RateLimitError   — API rate limit exceeded
│   ├── APITimeoutError  — Request timeout
│   └── ParseError       — Invalid LLM response format
└── SessionError         — Session management failures
```

---

## 7.3 Edge Cases by Module

### 7.3.1 Configuration

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-CFG-01 | Missing API key | `ANTHROPIC_API_KEY` env var not set | Throw `ConfigError`, log clear message, exit process |
| EC-CFG-02 | Missing DB key | `AGENTDB_API_KEY` env var not set | Throw `ConfigError`, log clear message, exit process |
| EC-CFG-03 | Invalid numeric config | `MAX_CONTEXT_MESSAGES = "abc"` | Use default value, log warning |
| EC-CFG-04 | Negative numeric config | `MAX_CONTEXT_MESSAGES = -5` | Use default value, log warning |
| EC-CFG-05 | Empty string env var | `ANTHROPIC_API_KEY = ""` | Treat as missing, throw `ConfigError` |

### 7.3.2 Database Connection

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-DB-01 | Connection timeout | AgentDB unreachable | Retry 3 times with exponential backoff, then throw |
| EC-DB-02 | Connection drop mid-session | Network interruption | Detect on next query, attempt reconnect |
| EC-DB-03 | Schema init failure | Corrupted database | Log error, attempt fresh schema creation |
| EC-DB-04 | Concurrent writes | Rare in single-user CLI | SQLite handles with WAL mode; catch BUSY errors |
| EC-DB-05 | Database full | Storage limit reached | Log error, switch to degraded mode (no new writes) |

### 7.3.3 User Management

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-USR-01 | First-time user | No user record exists | Create new profile with `name = null`, greet warmly |
| EC-USR-02 | Empty userId | User provides empty string | Reject with `ValidationError` |
| EC-USR-03 | Very long userId | userId > 255 chars | Truncate or reject with `ValidationError` |
| EC-USR-04 | Special chars in userId | userId contains SQL-unsafe chars | Use parameterized queries (already safe) |
| EC-USR-05 | User profile update race | Two sessions update same user | Last-write-wins (acceptable for single-agent) |

### 7.3.4 Conversation & Messaging

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-MSG-01 | Empty message | User sends empty/whitespace | Prompt user to type something, do not save |
| EC-MSG-02 | Very long message | > 10,000 characters | Reject with `ValidationError`, inform user |
| EC-MSG-03 | Control characters | User input contains \x00, \x01, etc. | Sanitize before processing |
| EC-MSG-04 | Multi-language input | User switches languages | Agent adapts; memory stored in original language |
| EC-MSG-05 | Rapid sequential messages | User sends before agent responds | Queue and process sequentially |
| EC-MSG-06 | First message in session | No conversation history yet | Agent introduces itself, asks user's name |
| EC-MSG-07 | Session with no messages | Session created but user exits immediately | Save with "Empty session" summary |

### 7.3.5 Memory Management

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-MEM-01 | No memories exist | First-time user | Return empty arrays, agent converses without memory |
| EC-MEM-02 | Memory contradiction | "My dog is Max" then "My dog is Buddy" | Invalidate old memory, save new one |
| EC-MEM-03 | Duplicate memory | Same fact stated twice | Boost confidence, do not create duplicate |
| EC-MEM-04 | Low-confidence extraction | LLM uncertain about fact | Save with low confidence, do not proactively recall |
| EC-MEM-05 | Memory extraction fails | LLM returns invalid JSON | Log warning, continue conversation normally |
| EC-MEM-06 | Too many memories | User has 10,000+ memories | Pagination, only load top-N relevant |
| EC-MEM-07 | Memory with expired relevance | Very old, never-recalled memory | Low relevance score, naturally deprioritized |
| EC-MEM-08 | Sensitive information | User shares passwords, credit cards | Do NOT store; add filter in extraction |
| EC-MEM-09 | Memory keyword no-match | Current input has no keyword overlap with memories | Fall back to high-confidence recent memories |

### 7.3.6 Emotional State

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-EMO-01 | Emotion detection fails | LLM error or parse failure | Default to neutral, continue normally |
| EC-EMO-02 | Ambiguous emotion | Mixed signals in message | Report dominant emotion with lower intensity |
| EC-EMO-03 | Rapid mood swing | Happy → angry in same session | Track both; agent adapts to latest |
| EC-EMO-04 | No emotion data | Emotion detection disabled or empty | Skip emotional context in LLM prompt |

### 7.3.7 LLM (Claude API)

| # | Edge Case | Trigger | Expected Behavior |
|---|-----------|---------|-------------------|
| EC-LLM-01 | Rate limit exceeded | Too many API calls | Wait 5s, retry up to 2 times |
| EC-LLM-02 | API timeout | Response takes > 30s | Return fallback message to user |
| EC-LLM-03 | Invalid response format | LLM returns non-text | Extract first text block, or use fallback |
| EC-LLM-04 | Empty response | LLM returns empty content | Return fallback message |
| EC-LLM-05 | Context window exceeded | Too many messages in prompt | Truncate oldest messages, keep system + recent |
| EC-LLM-06 | API key revoked | Authentication failure | Log critical error, inform user, exit gracefully |

---

## 7.4 Degraded Mode Operation

When the database is temporarily unavailable, the system operates in degraded mode:

```
DEGRADED MODE BEHAVIOR:
  - Conversation continues using only in-memory session state
  - No new memories are saved (queued for later)
  - No conversation history is persisted (queued for later)
  - Agent informs user: "Hafızamda geçici bir sorun var, ama sohbete devam edebiliriz!"
  - On reconnection, flush queued operations
  - TEST: Agent continues conversation in degraded mode
  - TEST: Queued operations are flushed on reconnection
```

---

## 7.5 Error Handling Strategy Matrix

| Layer | Strategy | Fallback |
|-------|----------|----------|
| Configuration | Fail fast | Exit with clear error message |
| Database Connection | Retry with backoff (3x) | Degraded mode |
| Database Query | Retry once | Log + skip operation |
| LLM Main Call | Retry with backoff (2x) | Friendly error message to user |
| LLM Extraction | No retry | Log warning, skip extraction |
| LLM Emotion | No retry | Default to neutral |
| Input Validation | Reject immediately | Prompt user to re-enter |
| Memory Search | Catch + empty result | Conversation without memory |

---

## 7.6 Sensitive Data Filtering

```
FUNCTION containsSensitiveData(text: string) -> boolean:
  // TEST: Detects credit card patterns
  // TEST: Detects password mentions
  // TEST: Detects SSN/TC kimlik no patterns
  // TEST: Does NOT flag normal numbers

  SENSITIVE_PATTERNS = [
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,    // Credit card
    /\b\d{3}[\s-]?\d{2}[\s-]?\d{4}\b/,                  // SSN pattern
    /\b\d{11}\b/,                                         // TC Kimlik No
    /password\s*[:=]\s*\S+/i,                             // Password mention
    /şifre\s*[:=]\s*\S+/i,                                // Turkish password
  ]

  FOR EACH pattern IN SENSITIVE_PATTERNS:
    IF pattern.test(text):
      RETURN true
    END IF
  END FOR

  RETURN false
END FUNCTION
```

---

## 7.7 Logging Strategy

| Level | Usage | Example |
|-------|-------|---------|
| ERROR | System failures requiring attention | DB connection lost, API key invalid |
| WARN | Recoverable issues | Memory extraction failed, emotion parse error |
| INFO | Normal operations | Session started, memory saved, session ended |
| DEBUG | Detailed flow tracing | LLM request/response, SQL queries |

```
FUNCTION log(level, module, message, metadata?):
  // TEST: Log output includes timestamp, level, module, message
  // TEST: Sensitive data is NOT included in logs
  // TEST: DEBUG logs are suppressed in production

  timestamp = NOW().toISOString()
  entry = "[{timestamp}] [{level}] [{module}] {message}"

  IF metadata AND NOT containsSensitiveData(JSON.stringify(metadata)):
    entry += " | " + JSON.stringify(metadata)
  END IF

  console[level.toLowerCase()](entry)
END FUNCTION
```
