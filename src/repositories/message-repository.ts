/**
 * Message repository — CRUD operations for the `messages` table.
 * All methods receive the AgentDbClient as a parameter (dependency injection).
 *
 * TEST: saveMessage persists message with correct role and content
 * TEST: getSessionMessages returns messages ordered by timestamp ASC
 * TEST: getRecentMessages respects the limit parameter
 */

import { randomUUID } from "crypto";
import type { AgentDbClient, DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { mapRowToMessage } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";
import { debug } from "../utils/logger.js";
import type { Message, DbRow } from "../types/index.js";
import type { CreateMessageDto } from "../types/index.js";

function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── Repository Methods ───────────────────────────────────────────────────────

/**
 * Save a new message to the database.
 *
 * @throws {QueryError} on database failure
 */
export async function saveMessage(
  client: AgentDbClient,
  dto: CreateMessageDto
): Promise<Message> {
  const id = randomUUID();
  const now = new Date().toISOString();

  debug("Saving message", { id, sessionId: dto.sessionId, role: dto.role });

  try {
    await client.execute({
      sql: `INSERT INTO messages (id, session_id, user_id, role, content, timestamp, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [id, dto.sessionId, dto.userId, dto.role, dto.content, now, now],
    });

    const result = await client.execute({
      sql: "SELECT * FROM messages WHERE id = ?",
      params: [id],
    });

    if (result.rows.length === 0) {
      throw new QueryError("Message not found after insert", "INSERT INTO messages");
    }
    return mapRowToMessage(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`saveMessage failed: ${cause.message}`, "INSERT INTO messages", cause);
  }
}

/**
 * Get messages for a session, ordered by timestamp ascending.
 * Optionally limit to the most recent N messages.
 *
 * @throws {QueryError} on database failure
 */
export async function getSessionMessages(
  client: AgentDbClient,
  sessionId: string,
  limit?: number
): Promise<Message[]> {
  try {
    const sql = limit
      ? `SELECT * FROM (SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp DESC LIMIT ?) ORDER BY timestamp ASC`
      : "SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp ASC";

    const params: unknown[] = limit ? [sessionId, limit] : [sessionId];

    const result = await client.execute({ sql, params });
    return result.rows.map((row) => mapRowToMessage(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`getSessionMessages failed for session ${sessionId}: ${cause.message}`, "SELECT * FROM messages WHERE session_id = ?", cause);
  }
}

/**
 * Get the most recent N messages for a user across all sessions.
 * Ordered by timestamp descending.
 *
 * @throws {QueryError} on database failure
 */
export async function getRecentMessages(
  client: AgentDbClient,
  userId: string,
  limit: number = 20
): Promise<Message[]> {
  try {
    const result = await client.execute({
      sql: "SELECT * FROM messages WHERE user_id = ? ORDER BY timestamp DESC LIMIT ?",
      params: [userId, limit],
    });
    return result.rows.map((row) => mapRowToMessage(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`getRecentMessages failed for user ${userId}: ${cause.message}`, "SELECT * FROM messages WHERE user_id = ?", cause);
  }
}
