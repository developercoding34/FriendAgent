# Phase 1 — Functional Requirements

## 1.1 Project Overview

**System Name:** Persistent Memory Friend Agent  
**Purpose:** A general-purpose AI friend that engages in warm, natural conversations, remembers past interactions, and persistently stores learned information about users.

**Tech Stack:**
- Language: TypeScript (Node.js)
- LLM: Claude Agent SDK (`@anthropic-ai/sdk`)
- Database: AgentDB (`@agentdb/sdk`) — persistent memory over SQLite/cloud
- Config: `dotenv` for environment variable management

---

## 1.2 Core Functional Requirements

### FR-01: Natural Conversation
- **Priority:** Must-have
- The agent MUST conduct warm, friendly, natural conversations in the user's language.
- The agent MUST adapt its tone based on conversational context (humor, empathy, enthusiasm).
- The agent MUST handle multi-turn conversations maintaining context within a session.

### FR-02: User Identification
- **Priority:** Must-have
- The system MUST identify users by a unique `userId` provided at session start.
- The system MUST create a new user profile on first interaction.
- The system MUST load existing user profile and history for returning users.

### FR-03: Persistent Memory — User Profile
- **Priority:** Must-have
- The agent MUST store and recall the user's name.
- The agent MUST store and recall user preferences (language, communication style, topics of interest).
- The agent MUST store and recall personal facts about the user (birthday, occupation, hobbies, family members, pets, etc.).
- The agent MUST update user profile when new information is learned or corrections are made.

### FR-04: Persistent Memory — Conversation History
- **Priority:** Must-have
- The system MUST persist all messages (user + agent) with timestamps.
- The system MUST associate each message with a `sessionId` and `userId`.
- The system MUST retrieve recent conversation history to provide context to the LLM.
- The system SHOULD support configurable history depth (e.g., last N messages or last N sessions).

### FR-05: Persistent Memory — Learned Facts & Memories
- **Priority:** Must-have
- The agent MUST extract and store important facts from conversations (e.g., "User's dog is named Max").
- The agent MUST categorize memories by type: `personal_fact`, `preference`, `event`, `relationship`, `emotion`.
- The agent MUST proactively recall relevant memories during conversation.
- The agent MUST update or invalidate stale memories when contradicted.

### FR-06: Emotional State Tracking
- **Priority:** Should-have
- The agent SHOULD detect and track the user's emotional state during conversation.
- The agent SHOULD adapt its responses to match the user's emotional needs (comfort, celebration, support).
- The agent SHOULD persist emotional state changes with timestamps for long-term awareness.

### FR-07: Memory Search & Retrieval
- **Priority:** Must-have
- The system MUST support keyword-based search across stored memories.
- The system MUST support category-filtered retrieval of memories.
- The system MUST rank memories by relevance and recency.

### FR-08: Session Management
- **Priority:** Must-have
- The system MUST create a new session for each conversation start.
- The system MUST persist session metadata (start time, end time, summary).
- The system MUST gracefully handle session resumption.

---

## 1.3 Non-Functional Requirements

### NFR-01: Performance
- Conversation response time MUST be under 5 seconds (excluding LLM latency).
- Memory retrieval MUST complete within 500ms for up to 10,000 stored facts per user.

### NFR-02: Security
- All API keys and secrets MUST be managed via environment variables.
- No credentials SHALL be hardcoded in source code.
- User data MUST be isolated per `userId` (no cross-user data leakage).

### NFR-03: Reliability
- The system MUST handle AgentDB connection failures gracefully with retry logic.
- The system MUST function in degraded mode if memory is temporarily unavailable.
- All database operations MUST be wrapped in error handling.

### NFR-04: Scalability
- Memory schema MUST support unlimited users.
- Conversation history MUST support efficient pagination and pruning.

### NFR-05: Modularity
- Each concern (conversation, memory, user profile, emotion tracking) MUST be in its own module.
- All modules MUST have clear interfaces for testability.
- No single file SHALL exceed 500 lines.

---

## 1.4 Acceptance Criteria Summary

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Agent greets returning user by name | Integration test |
| AC-02 | Agent recalls a fact from a previous session | Integration test |
| AC-03 | Agent stores new facts during conversation | Unit test + DB assertion |
| AC-04 | Agent handles first-time user gracefully | Unit test |
| AC-05 | Agent updates stale/contradicted memories | Unit test |
| AC-06 | Agent adapts tone to emotional context | Manual + integration test |
| AC-07 | No secrets in source code | Static analysis |
| AC-08 | All inputs validated before processing | Unit test |
| AC-09 | Graceful degradation on DB failure | Integration test |
| AC-10 | Response time within limits | Performance test |
