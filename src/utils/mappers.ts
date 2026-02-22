/**
 * Database row → TypeScript entity mappers.
 * Converts SQLite snake_case columns to camelCase TypeScript interfaces.
 * Handles null values and integer-boolean conversions.
 */

import type { DbRow } from "../types/index.js";
import type {
  User,
  Session,
  Message,
  Memory,
  UserPreference,
  EmotionalState,
} from "../types/index.js";
import type { MemoryCategory, EmotionType, MessageRole } from "../types/index.js";

/** Safely extract a string column — returns empty string if null */
function str(row: DbRow, col: string): string {
  const val = row[col];
  return val != null ? String(val) : "";
}

/** Safely extract a nullable string column */
function strOrNull(row: DbRow, col: string): string | null {
  const val = row[col];
  return val != null ? String(val) : null;
}

/** Safely extract a number column — returns 0 if null/invalid */
function num(row: DbRow, col: string): number {
  const val = row[col];
  if (val == null) return 0;
  const parsed = Number(val);
  return isNaN(parsed) ? 0 : parsed;
}

/** Convert SQLite integer boolean (0/1) to TypeScript boolean */
function intBool(row: DbRow, col: string): boolean {
  const val = row[col];
  return val === 1 || val === "1";
}

/**
 * Map a raw DB row to a User entity.
 */
export function mapRowToUser(row: DbRow): User {
  return {
    id: str(row, "id"),
    name: strOrNull(row, "name"),
    language: str(row, "language") || "tr",
    firstSeenAt: str(row, "first_seen_at"),
    lastSeenAt: str(row, "last_seen_at"),
    totalSessions: num(row, "total_sessions"),
    createdAt: str(row, "created_at"),
    updatedAt: str(row, "updated_at"),
  };
}

/**
 * Map a raw DB row to a Session entity.
 */
export function mapRowToSession(row: DbRow): Session {
  return {
    id: str(row, "id"),
    userId: str(row, "user_id"),
    startedAt: str(row, "started_at"),
    endedAt: strOrNull(row, "ended_at"),
    summary: strOrNull(row, "summary"),
    messageCount: num(row, "message_count"),
    createdAt: str(row, "created_at"),
  };
}

/**
 * Map a raw DB row to a Message entity.
 */
export function mapRowToMessage(row: DbRow): Message {
  return {
    id: str(row, "id"),
    sessionId: str(row, "session_id"),
    userId: str(row, "user_id"),
    role: str(row, "role") as MessageRole,
    content: str(row, "content"),
    timestamp: str(row, "timestamp"),
    createdAt: str(row, "created_at"),
  };
}

/**
 * Map a raw DB row to a Memory entity.
 */
export function mapRowToMemory(row: DbRow): Memory {
  return {
    id: str(row, "id"),
    userId: str(row, "user_id"),
    category: str(row, "category") as MemoryCategory,
    content: str(row, "content"),
    sourceMessageId: strOrNull(row, "source_message_id"),
    confidence: num(row, "confidence"),
    isActive: intBool(row, "is_active"),
    learnedAt: str(row, "learned_at"),
    lastRecalledAt: strOrNull(row, "last_recalled_at"),
    recallCount: num(row, "recall_count"),
    createdAt: str(row, "created_at"),
    updatedAt: str(row, "updated_at"),
  };
}

/**
 * Map a raw DB row to a UserPreference entity.
 */
export function mapRowToUserPreference(row: DbRow): UserPreference {
  return {
    id: str(row, "id"),
    userId: str(row, "user_id"),
    key: str(row, "key"),
    value: str(row, "value"),
    learnedAt: str(row, "learned_at"),
    updatedAt: str(row, "updated_at"),
  };
}

/**
 * Map a raw DB row to an EmotionalState entity.
 */
export function mapRowToEmotionalState(row: DbRow): EmotionalState {
  return {
    id: str(row, "id"),
    userId: str(row, "user_id"),
    sessionId: str(row, "session_id"),
    emotion: str(row, "emotion") as EmotionType,
    intensity: num(row, "intensity"),
    detectedAt: str(row, "detected_at"),
    sourceMessageId: strOrNull(row, "source_message_id"),
    createdAt: str(row, "created_at"),
  };
}
