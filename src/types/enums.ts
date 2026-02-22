/**
 * Core enumerations for the Friend Agent domain.
 * These are pure type definitions — no runtime logic.
 */

/** Classification categories for learned memories */
export type MemoryCategory =
  | "personal_fact"  // Name, birthday, occupation, etc.
  | "preference"     // Likes, dislikes, favorites
  | "event"          // Past or upcoming events
  | "relationship"   // Family, friends, pets
  | "emotion";       // Emotional experiences or patterns

/** Supported emotional states detected from user messages */
export type EmotionType =
  | "happy"
  | "sad"
  | "angry"
  | "anxious"
  | "neutral"
  | "excited";

/** Role of message sender in a conversation turn */
export type MessageRole = "user" | "assistant";

/** Lifecycle status of a conversation session */
export type SessionStatus = "active" | "ended";

/** Logging verbosity levels */
export type LogLevel = "debug" | "info" | "warn" | "error";

/** All valid MemoryCategory values for runtime validation */
export const MEMORY_CATEGORIES: readonly MemoryCategory[] = [
  "personal_fact",
  "preference",
  "event",
  "relationship",
  "emotion",
] as const;

/** All valid EmotionType values for runtime validation */
export const EMOTION_TYPES: readonly EmotionType[] = [
  "happy",
  "sad",
  "angry",
  "anxious",
  "neutral",
  "excited",
] as const;

/** All valid MessageRole values for runtime validation */
export const MESSAGE_ROLES: readonly MessageRole[] = [
  "user",
  "assistant",
] as const;
