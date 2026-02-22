/**
 * Input validation functions for user-facing and internal data.
 * All functions are pure — no side effects.
 */

import { ValidationError } from "./errors.js";
import {
  MEMORY_CATEGORIES,
  EMOTION_TYPES,
  MESSAGE_ROLES,
} from "../types/index.js";
import type { MemoryCategory, EmotionType, MessageRole } from "../types/index.js";

/** Maximum allowed length for a single user message */
const MAX_MESSAGE_LENGTH = 10_000;
/** Minimum length for a user message to trigger memory extraction */
const MIN_EXTRACTION_LENGTH = 10;
/** UUID v4 regex pattern */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** ISO 639-1 language code pattern (2-letter) */
const LANGUAGE_CODE_PATTERN = /^[a-z]{2}$/i;
/** Valid preference key pattern (alphanumeric + underscore) */
const PREFERENCE_KEY_PATTERN = /^[a-zA-Z0-9_]+$/;
/** Maximum length for a user display name */
const MAX_USER_NAME_LENGTH = 100;
/**
 * Prompt-injection keywords — names containing these trigger sanitization.
 * Kept intentionally broad to block obvious injection attempts.
 */
const PROMPT_INJECTION_PATTERN =
  /ignore\s+(all\s+)?previous|disregard|system\s+prompt|you\s+are\s+now|new\s+instructions|forget\s+(everything|all)/i;
/** Printable ASCII + extended Latin: blocks control chars and invisible Unicode */
const SAFE_NAME_PATTERN = /^[\x20-\x7E\u00C0-\u024F]+$/;

/**
 * Validate and sanitize raw user input from stdin.
 * Returns the trimmed input if valid.
 *
 * @throws {ValidationError} if input is empty or exceeds max length
 */
export function validateUserInput(input: string): string {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new ValidationError(
      "User input must not be empty",
      "content",
      "non-empty string"
    );
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new ValidationError(
      `User input exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters`,
      "content",
      `max ${MAX_MESSAGE_LENGTH} characters`
    );
  }
  return trimmed;
}

/**
 * Check whether a string is a valid UUID v4.
 */
export function isValidUUID(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * Validate a user ID — must be non-empty (any string accepted as user identifier).
 * UUIDs are preferred but not enforced at runtime for flexibility.
 *
 * @throws {ValidationError} if userId is empty
 */
export function validateUserId(userId: string): string {
  const trimmed = userId.trim();
  if (trimmed.length === 0) {
    throw new ValidationError(
      "User ID must not be empty",
      "userId",
      "non-empty string"
    );
  }
  return trimmed;
}

/**
 * Validate a confidence value is within [0.0, 1.0].
 *
 * @throws {ValidationError} if out of range
 */
export function validateConfidence(confidence: number): number {
  if (confidence < 0 || confidence > 1 || isNaN(confidence)) {
    throw new ValidationError(
      `Confidence must be between 0.0 and 1.0, got: ${confidence}`,
      "confidence",
      "0.0 <= x <= 1.0"
    );
  }
  return confidence;
}

/**
 * Validate an intensity value is within [0.0, 1.0].
 *
 * @throws {ValidationError} if out of range
 */
export function validateIntensity(intensity: number): number {
  if (intensity < 0 || intensity > 1 || isNaN(intensity)) {
    throw new ValidationError(
      `Intensity must be between 0.0 and 1.0, got: ${intensity}`,
      "intensity",
      "0.0 <= x <= 1.0"
    );
  }
  return intensity;
}

/**
 * Type guard for MemoryCategory values.
 */
export function isValidMemoryCategory(value: string): value is MemoryCategory {
  return (MEMORY_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Type guard for EmotionType values.
 */
export function isValidEmotionType(value: string): value is EmotionType {
  return (EMOTION_TYPES as readonly string[]).includes(value);
}

/**
 * Type guard for MessageRole values.
 */
export function isValidMessageRole(value: string): value is MessageRole {
  return (MESSAGE_ROLES as readonly string[]).includes(value);
}

/**
 * Validate a preference key (alphanumeric + underscores only).
 *
 * @throws {ValidationError} if key format is invalid
 */
export function validatePreferenceKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length === 0 || !PREFERENCE_KEY_PATTERN.test(trimmed)) {
    throw new ValidationError(
      `Preference key must be non-empty and contain only alphanumeric characters and underscores: "${key}"`,
      "key",
      "alphanumeric + underscore"
    );
  }
  return trimmed;
}

/**
 * Validate an ISO 639-1 language code (2-letter).
 * Returns the code in lowercase.
 *
 * @throws {ValidationError} if invalid
 */
export function validateLanguageCode(lang: string): string {
  const trimmed = lang.trim();
  if (!LANGUAGE_CODE_PATTERN.test(trimmed)) {
    throw new ValidationError(
      `Language code must be a 2-letter ISO 639-1 code: "${lang}"`,
      "language",
      "2-letter ISO 639-1 code"
    );
  }
  return trimmed.toLowerCase();
}

/**
 * Returns true if a message is long enough to warrant memory extraction.
 */
export function isExtractable(content: string): boolean {
  return content.trim().length >= MIN_EXTRACTION_LENGTH;
}

/**
 * Validate a user display name collected from stdin.
 * Enforces maximum length, printable-character constraint, and blocks
 * obvious prompt-injection attempts.
 *
 * Returns the trimmed, safe name, or falls back to "Misafir" if the
 * input is empty after trimming.
 *
 * @throws {ValidationError} if input contains control characters or injection patterns
 */
export function validateUserName(rawName: string): string {
  const trimmed = rawName.trim();

  // Empty → use default guest name (caller may also supply a fallback)
  if (trimmed.length === 0) return "Misafir";

  // Reject control characters / non-printable Unicode
  if (!SAFE_NAME_PATTERN.test(trimmed)) {
    throw new ValidationError(
      "Name contains invalid characters. Please use only printable characters.",
      "userName",
      "printable characters only"
    );
  }

  // Reject obvious prompt-injection patterns
  if (PROMPT_INJECTION_PATTERN.test(trimmed)) {
    throw new ValidationError(
      "Name contains disallowed content.",
      "userName",
      "no injection keywords"
    );
  }

  // Enforce maximum length
  if (trimmed.length > MAX_USER_NAME_LENGTH) {
    throw new ValidationError(
      `Name must not exceed ${MAX_USER_NAME_LENGTH} characters`,
      "userName",
      `max ${MAX_USER_NAME_LENGTH} characters`
    );
  }

  return trimmed;
}
