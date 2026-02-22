/**
 * Session service — session lifecycle management and conversation context assembly.
 * Orchestrates session creation, termination, and full ConversationContext building.
 *
 * TEST: startSession creates a new session for a user
 * TEST: endSession marks session as ended with summary
 * TEST: buildConversationContext assembles all required data
 * TEST: buildConversationContext returns empty memories on DB failure (degraded mode)
 */

import type { ClaudeClient } from "../clients/claude-client.js";
import type { AgentDbClient } from "../clients/agentdb-client.js";
import {
  createSession,
  endSession as endSessionRepo,
} from "../repositories/session-repository.js";
import { getSessionMessages } from "../repositories/message-repository.js";
import { findRelevantMemories } from "../repositories/memory-repository.js";
import { getUserPreferences, incrementSessionCount } from "./user-service.js";
import { warn, info, debug } from "../utils/logger.js";
import type { Session, ConversationContext, User, EmotionalState, DbRow } from "../types/index.js";
import type { DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { mapRowToEmotionalState } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";

function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SESSION_SUMMARY_MAX_TOKENS = 256;

// ─── Session Lifecycle ────────────────────────────────────────────────────────

/**
 * Start a new session for the given user.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID
 * @returns Newly created Session entity
 * @throws {QueryError} on database failure
 */
export async function startSession(
  agentDbClient: AgentDbClient,
  userId: string
): Promise<Session> {
  info("Starting new session", { userId });
  const session = await createSession(agentDbClient, userId);
  debug("Session started", { sessionId: session.id });
  return session;
}

/**
 * End a session, generate a summary, and update user stats.
 *
 * @param agentDbClient - AgentDB client
 * @param claudeClient - Claude API client (for summary generation)
 * @param sessionId - Session UUID to end
 * @param user - User entity (for stats update)
 */
export async function endSession(
  agentDbClient: AgentDbClient,
  claudeClient: ClaudeClient,
  sessionId: string,
  user: User
): Promise<void> {
  info("Ending session", { sessionId, userId: user.id });

  let summary: string | undefined;

  try {
    const messages = await getSessionMessages(agentDbClient, sessionId);
    if (messages.length > 0) {
      summary = await generateSessionSummary(claudeClient, messages.map((m) => `${m.role}: ${m.content}`));
    }
  } catch (err) {
    warn("Failed to generate session summary", {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  await endSessionRepo(agentDbClient, sessionId, summary);
  await incrementSessionCount(agentDbClient, user.id, user.totalSessions);

  info("Session ended", { sessionId });
}

// ─── Context Assembly ─────────────────────────────────────────────────────────

/**
 * Build the complete ConversationContext for an LLM call.
 * Fetches recent messages, relevant memories, current emotion, and user preferences.
 * Degrades gracefully — missing data returns empty arrays/null rather than throwing.
 *
 * @param agentDbClient - AgentDB client
 * @param user - User entity
 * @param session - Current session entity
 * @param currentMessage - Current user message (for memory relevance scoring)
 * @param maxMessages - Max messages to include in context window (default: 50)
 * @returns Full ConversationContext bundle
 */
export async function buildConversationContext(
  agentDbClient: AgentDbClient,
  user: User,
  session: Session,
  currentMessage: string,
  maxMessages: number = 50
): Promise<ConversationContext> {
  debug("Building conversation context", { userId: user.id, sessionId: session.id });

  // Fetch all context components in parallel with individual error isolation
  const [recentMessages, relevantMemories, currentEmotion, userPreferences] =
    await Promise.all([
      getSessionMessages(agentDbClient, session.id, maxMessages).catch((err) => {
        warn("Failed to fetch session messages for context", {
          error: err instanceof Error ? err.message : String(err),
        });
        return [];
      }),
      findRelevantMemories(agentDbClient, user.id, currentMessage).catch((err) => {
        warn("Failed to fetch memories for context", {
          error: err instanceof Error ? err.message : String(err),
        });
        return [];
      }),
      findLatestEmotionalState(agentDbClient, user.id, session.id).catch((err) => {
        warn("Failed to fetch emotional state for context", {
          error: err instanceof Error ? err.message : String(err),
        });
        return null;
      }),
      getUserPreferences(agentDbClient, user.id).catch((err) => {
        warn("Failed to fetch user preferences for context", {
          error: err instanceof Error ? err.message : String(err),
        });
        return [];
      }),
    ]);

  return {
    user,
    currentSession: session,
    recentMessages,
    relevantMemories,
    currentEmotion,
    userPreferences,
  };
}

// ─── Private Helpers ──────────────────────────────────────────────────────────

/**
 * Find the most recent emotional state for a user in a session.
 */
async function findLatestEmotionalState(
  agentDbClient: AgentDbClient,
  userId: string,
  sessionId: string
): Promise<EmotionalState | null> {
  try {
    const result = await agentDbClient.execute({
      sql: `SELECT * FROM emotional_states
            WHERE user_id = ? AND session_id = ?
            ORDER BY detected_at DESC
            LIMIT 1`,
      params: [userId, sessionId],
    });
    if (result.rows.length === 0) return null;
    return mapRowToEmotionalState(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findLatestEmotionalState failed: ${cause.message}`, "SELECT * FROM emotional_states", cause);
  }
}

/**
 * Generate a concise summary of a session using Claude.
 * Non-critical — caller should handle failures gracefully.
 */
async function generateSessionSummary(
  claudeClient: ClaudeClient,
  messageLines: string[]
): Promise<string> {
  const transcript = messageLines.slice(-20).join("\n"); // Last 20 lines
  const prompt = `Summarize this conversation in 1-2 sentences, focusing on key topics discussed and anything important shared about the user:

${transcript}

Summary:`;

  const response = await claudeClient.createExtraction(prompt, SESSION_SUMMARY_MAX_TOKENS);
  return response.trim();
}
