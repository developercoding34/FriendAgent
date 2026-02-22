/**
 * Barrel export — re-exports all types from the types layer.
 * Import everything via: import type { ... } from "./types/index.js"
 */

export type {
  MemoryCategory,
  EmotionType,
  MessageRole,
  SessionStatus,
  LogLevel,
} from "./enums.js";

export {
  MEMORY_CATEGORIES,
  EMOTION_TYPES,
  MESSAGE_ROLES,
} from "./enums.js";

export type {
  User,
  Session,
  Message,
  Memory,
  UserPreference,
  EmotionalState,
} from "./entities.js";

export type {
  ConversationContext,
  ExtractedMemory,
  LLMMessage,
  DbRow,
  RowMapper,
  EmotionResult,
  CreateMessageDto,
  CreateMemoryDto,
  CreateEmotionalStateDto,
} from "./dto.js";

export type {
  AgentConfig,
  DatabaseConfig,
  LLMConfig,
} from "./config.js";
