/**
 * Data Transfer Objects (DTOs) and composite types.
 * These are runtime-facing shapes passed between layers.
 */

import type { User, Session, Message, Memory, EmotionalState, UserPreference } from "./entities.js";
import type { MemoryCategory, MessageRole } from "./enums.js";

/**
 * Full context bundle assembled before each LLM call.
 * Passed from conversationService → promptBuilder.
 */
export interface ConversationContext {
  user: User;
  currentSession: Session;
  /** Last N messages ordered by timestamp ascending */
  recentMessages: Message[];
  /** Memories relevant to current topic — only isActive === true */
  relevantMemories: Memory[];
  /** Most recently detected emotion for this session */
  currentEmotion: EmotionalState | null;
  userPreferences: UserPreference[];
}

/**
 * Result of LLM-powered memory extraction from a conversation turn.
 * Validated before persistence.
 */
export interface ExtractedMemory {
  category: MemoryCategory;
  content: string;   // The fact text (non-empty)
  confidence: number; // 0.0 to 1.0
}

/**
 * Message shape sent to / received from the Claude API.
 * Distinct from the persisted Message entity.
 */
export interface LLMMessage {
  role: MessageRole;
  content: string;
}

/**
 * Raw database row — all column values are primitives.
 * Used as input to RowMapper functions.
 */
export interface DbRow {
  [key: string]: string | number | null;
}

/**
 * Generic mapper from a raw DB row to a typed entity.
 * Handles snake_case → camelCase and integer boolean conversion.
 */
export type RowMapper<T> = (row: DbRow) => T;

/**
 * Result of LLM emotion detection.
 * Returned by detectEmotionWithLLM() before persistence.
 */
export interface EmotionResult {
  emotion: string;    // Raw string — validated against EmotionType
  intensity: number;  // 0.0 to 1.0
}

/**
 * Payload for creating a new Message record.
 */
export interface CreateMessageDto {
  sessionId: string;
  userId: string;
  role: MessageRole;
  content: string;
}

/**
 * Payload for creating a new Memory record.
 */
export interface CreateMemoryDto {
  userId: string;
  category: MemoryCategory;
  content: string;
  sourceMessageId?: string;
  confidence: number;
}

/**
 * Payload for creating a new EmotionalState record.
 */
export interface CreateEmotionalStateDto {
  userId: string;
  sessionId: string;
  emotion: string;
  intensity: number;
  sourceMessageId?: string;
}
