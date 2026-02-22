/**
 * Session repository — CRUD operations for the `sessions` table.
 * All methods receive the AgentDbClient as a parameter (dependency injection).
 *
 * TEST: createSession creates a session with active status (ended_at = null)
 * TEST: findActiveSession returns null when no active session exists
 * TEST: endSession sets ended_at timestamp
 * TEST: findRecentSessions returns sessions ordered by started_at DESC
 */

import { randomUUID } from "crypto";
import type { AgentDbClient, DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { mapRowToSession } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";
import { debug } from "../utils/logger.js";
import type { Session, DbRow } from "../types/index.js";

function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── Repository Methods ───────────────────────────────────────────────────────

/**
 * Create a new conversation session for a user.
 *
 * @throws {QueryError} on database failure
 */
export async function createSession(
  client: AgentDbClient,
  userId: string
): Promise<Session> {
  const id = randomUUID();
  const now = new Date().toISOString();

  debug("Creating session", { id, userId });

  try {
    await client.execute({
      sql: `INSERT INTO sessions (id, user_id, started_at, ended_at, summary, message_count, created_at)
            VALUES (?, ?, ?, NULL, NULL, 0, ?)`,
      params: [id, userId, now, now],
    });

    const session = await findSessionById(client, id);
    if (!session) {
      throw new QueryError("Session not found after insert", "INSERT INTO sessions");
    }
    return session;
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`createSession failed for user ${userId}: ${cause.message}`, "INSERT INTO sessions", cause);
  }
}

/**
 * Find a session by its UUID.
 * Returns null if not found.
 */
async function findSessionById(
  client: AgentDbClient,
  sessionId: string
): Promise<Session | null> {
  const result = await client.execute({
    sql: "SELECT * FROM sessions WHERE id = ?",
    params: [sessionId],
  });
  if (result.rows.length === 0) return null;
  return mapRowToSession(toDbRow(result.rows[0]));
}

/**
 * Find the active (not-ended) session for a user.
 * Returns null if no active session.
 *
 * @throws {QueryError} on database failure
 */
export async function findActiveSession(
  client: AgentDbClient,
  userId: string
): Promise<Session | null> {
  try {
    const result = await client.execute({
      sql: "SELECT * FROM sessions WHERE user_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1",
      params: [userId],
    });
    if (result.rows.length === 0) return null;
    return mapRowToSession(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findActiveSession failed for user ${userId}: ${cause.message}`, "SELECT * FROM sessions WHERE user_id = ? AND ended_at IS NULL", cause);
  }
}

/**
 * Mark a session as ended, optionally saving a summary.
 *
 * @throws {QueryError} on database failure
 */
export async function endSession(
  client: AgentDbClient,
  sessionId: string,
  summary?: string
): Promise<void> {
  const now = new Date().toISOString();
  debug("Ending session", { sessionId });

  try {
    await client.execute({
      sql: "UPDATE sessions SET ended_at = ?, summary = ? WHERE id = ?",
      params: [now, summary ?? null, sessionId],
    });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`endSession failed for ${sessionId}: ${cause.message}`, "UPDATE sessions SET ended_at", cause);
  }
}

/**
 * Increment the message count for a session.
 *
 * @throws {QueryError} on database failure
 */
export async function incrementMessageCount(
  client: AgentDbClient,
  sessionId: string
): Promise<void> {
  try {
    await client.execute({
      sql: "UPDATE sessions SET message_count = message_count + 1 WHERE id = ?",
      params: [sessionId],
    });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`incrementMessageCount failed for ${sessionId}: ${cause.message}`, "UPDATE sessions SET message_count", cause);
  }
}

/**
 * Find the most recent N sessions for a user (ordered newest-first).
 *
 * @throws {QueryError} on database failure
 */
export async function findRecentSessions(
  client: AgentDbClient,
  userId: string,
  limit: number = 10
): Promise<Session[]> {
  try {
    const result = await client.execute({
      sql: "SELECT * FROM sessions WHERE user_id = ? ORDER BY started_at DESC LIMIT ?",
      params: [userId, limit],
    });
    return result.rows.map((row) => mapRowToSession(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findRecentSessions failed for user ${userId}: ${cause.message}`, "SELECT * FROM sessions WHERE user_id = ?", cause);
  }
}
