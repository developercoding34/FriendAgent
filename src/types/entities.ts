/**
 * Core entity interfaces — map directly to AgentDB (SQLite) tables.
 * All IDs are UUIDs. All timestamps are ISO 8601 strings.
 */

import type { MemoryCategory, EmotionType, MessageRole } from "./enums.js";

/** User profile — persisted across sessions */
export interface User {
  id: string;            // UUID — matches external userId input
  name: string | null;   // Display name, learned from conversation
  language: string;      // ISO 639-1 language code, default "tr"
  firstSeenAt: string;   // ISO 8601 timestamp
  lastSeenAt: string;    // ISO 8601 timestamp
  totalSessions: number; // Running count of completed sessions
  createdAt: string;     // ISO 8601
  updatedAt: string;     // ISO 8601
}

/** A single conversation session between user and agent */
export interface Session {
  id: string;              // UUID
  userId: string;          // FK → User.id
  startedAt: string;       // ISO 8601
  endedAt: string | null;  // ISO 8601; null if session is still active
  summary: string | null;  // AI-generated summary generated at session end
  messageCount: number;    // Running count of messages in session
  createdAt: string;       // ISO 8601
}

/** A single message exchanged in a session */
export interface Message {
  id: string;        // UUID
  sessionId: string; // FK → Session.id
  userId: string;    // FK → User.id
  role: MessageRole; // "user" | "assistant"
  content: string;   // Message text (non-empty)
  timestamp: string; // ISO 8601
  createdAt: string; // ISO 8601
}

/** A learned fact or memory about the user */
export interface Memory {
  id: string;                       // UUID
  userId: string;                   // FK → User.id
  category: MemoryCategory;         // Classification of memory type
  content: string;                  // The fact/memory text
  sourceMessageId: string | null;   // FK → Message.id (optional)
  confidence: number;               // 0.0 to 1.0
  isActive: boolean;                // true = current, false = invalidated
  learnedAt: string;                // ISO 8601
  lastRecalledAt: string | null;    // ISO 8601; null if never recalled
  recallCount: number;              // Times this memory was surfaced
  createdAt: string;                // ISO 8601
  updatedAt: string;                // ISO 8601
}

/** Key-value preference for a user (e.g., "favorite_color" → "blue") */
export interface UserPreference {
  id: string;        // UUID
  userId: string;    // FK → User.id
  key: string;       // Preference key (alphanumeric + underscore)
  value: string;     // Preference value
  learnedAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

/** Detected emotional state at a point in a session */
export interface EmotionalState {
  id: string;                      // UUID
  userId: string;                  // FK → User.id
  sessionId: string;               // FK → Session.id
  emotion: EmotionType;            // Detected emotion
  intensity: number;               // 0.0 to 1.0
  detectedAt: string;              // ISO 8601
  sourceMessageId: string | null;  // FK → Message.id (optional)
  createdAt: string;               // ISO 8601
}
