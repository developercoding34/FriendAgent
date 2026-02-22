/**
 * Configuration loading and validation.
 * Reads all values from process.env — no secrets in source code.
 * Exported config is frozen to prevent mutation after initialization.
 */

import "dotenv/config";
import type { AgentConfig } from "./types/index.js";
import type { LogLevel } from "./types/index.js";
import { ConfigError } from "./utils/errors.js";

const LOG_LEVELS: readonly LogLevel[] = ["debug", "info", "warn", "error"];

/**
 * Read a required environment variable.
 * Throws ConfigError if missing or empty.
 */
function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === "") {
    throw new ConfigError(
      `Missing required environment variable: ${key}`,
      key
    );
  }
  return value.trim();
}

/**
 * Read an optional environment variable with a default fallback.
 */
function optionalEnv(key: string, defaultValue: string): string {
  const value = process.env[key];
  if (!value || value.trim() === "") return defaultValue;
  return value.trim();
}

/**
 * Parse a numeric environment variable with a positive-integer constraint.
 * Falls back to defaultValue if parsing fails or result is non-positive.
 */
function parsePositiveInt(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  const parsed = parseInt(raw, 10);
  if (isNaN(parsed) || parsed <= 0) return defaultValue;
  return parsed;
}

/**
 * Parse and validate LOG_LEVEL environment variable.
 */
function parseLogLevel(defaultValue: LogLevel): LogLevel {
  const raw = process.env["LOG_LEVEL"]?.trim().toLowerCase();
  if (!raw) return defaultValue;
  if (LOG_LEVELS.includes(raw as LogLevel)) return raw as LogLevel;
  return defaultValue;
}

/**
 * Load, validate, and freeze the application configuration.
 * Must be called once at application startup before anything else.
 *
 * Requires ANTHROPIC_API_KEY to be set.
 *
 * @throws {ConfigError} if ANTHROPIC_API_KEY or AgentDB vars are missing
 */
export function loadConfig(): AgentConfig {
  const config: AgentConfig = {
    anthropicApiKey: requireEnv("ANTHROPIC_API_KEY"),
    agentDbApiKey: requireEnv("AGENTDB_API_KEY"),
    agentDbApiUrl: requireEnv("AGENTDB_API_URL"),
    databaseName: optionalEnv("DB_NAME", "friend_agent_db"),
    maxContextMessages: parsePositiveInt("MAX_CONTEXT_MESSAGES", 50),
    maxRelevantMemories: parsePositiveInt("MAX_RELEVANT_MEMORIES", 20),
    sessionTimeoutMinutes: parsePositiveInt("SESSION_TIMEOUT_MINUTES", 30),
    logLevel: parseLogLevel("info"),
  };

  // Immutable after creation — prevents accidental mutation
  return Object.freeze(config);
}
