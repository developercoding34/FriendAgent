/**
 * Application configuration interface.
 * All values are loaded from environment variables — never hardcoded.
 */

import type { LogLevel } from "./enums.js";

/**
 * Typed, validated configuration for the Friend Agent.
 * Created by loadConfig() in src/config.ts and frozen after creation.
 */
export interface AgentConfig {
  /** AgentDB API endpoint URL (AGENTDB_API_URL) */
  agentDbApiUrl: string;
  /** AgentDB authentication key (AGENTDB_API_KEY) */
  agentDbApiKey: string;
  /** Anthropic API key (ANTHROPIC_API_KEY) — required */
  anthropicApiKey: string;
  /** AgentDB database name (DB_NAME, default: "friend_agent_db") */
  databaseName: string;
  /** Maximum number of messages to include in LLM context window (MAX_CONTEXT_MESSAGES, default: 50) */
  maxContextMessages: number;
  /** Maximum number of memories to include per query (MAX_RELEVANT_MEMORIES, default: 20) */
  maxRelevantMemories: number;
  /** Auto-end session after N minutes of inactivity (SESSION_TIMEOUT_MINUTES, default: 30) */
  sessionTimeoutMinutes: number;
  /** Logging verbosity level (LOG_LEVEL, default: "info") */
  logLevel: LogLevel;
}

/**
 * AgentDB connection configuration derived from AgentConfig.
 * Passed to the AgentDB client constructor.
 */
export interface DatabaseConfig {
  apiUrl: string;
  apiKey: string;
  databaseName: string;
  /** Auto-generated UUID token per session */
  token: string;
}

/**
 * Claude LLM call configuration.
 * Used by the AnthropicClient wrapper.
 */
export interface LLMConfig {
  /** Anthropic API key — required */
  apiKey: string;
  /** Claude model identifier */
  model: string;
  /** Max tokens for conversation responses */
  maxConversationTokens: number;
  /** Max tokens for extraction (memory/emotion) responses */
  maxExtractionTokens: number;
}
