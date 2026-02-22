/**
 * Memory repository — CRUD operations for the `memories` table.
 * All methods receive the AgentDbClient as a parameter (dependency injection).
 *
 * TEST: saveMemory persists memory with correct category and confidence
 * TEST: findRelevantMemories returns only active memories
 * TEST: findByCategory filters correctly by category
 * TEST: updateConfidence clamps value between 0.0 and 1.0
 * TEST: deleteMemory (soft-delete) sets is_active = 0
 */

import { randomUUID } from "crypto";
import type { AgentDbClient, DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { mapRowToMemory } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";
import { debug } from "../utils/logger.js";
import type { Memory, DbRow, MemoryCategory, CreateMemoryDto } from "../types/index.js";

function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── Repository Methods ───────────────────────────────────────────────────────

/**
 * Save a new memory to the database.
 *
 * @throws {QueryError} on database failure
 */
export async function saveMemory(
  client: AgentDbClient,
  dto: CreateMemoryDto
): Promise<Memory> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const confidence = Math.max(0, Math.min(1, dto.confidence));

  debug("Saving memory", { id, userId: dto.userId, category: dto.category });

  try {
    await client.execute({
      sql: `INSERT INTO memories
              (id, user_id, category, content, source_message_id, confidence, is_active,
               learned_at, last_recalled_at, recall_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, NULL, 0, ?, ?)`,
      params: [
        id,
        dto.userId,
        dto.category,
        dto.content,
        dto.sourceMessageId ?? null,
        confidence,
        now,
        now,
        now,
      ],
    });

    const result = await client.execute({
      sql: "SELECT * FROM memories WHERE id = ?",
      params: [id],
    });

    if (result.rows.length === 0) {
      throw new QueryError("Memory not found after insert", "INSERT INTO memories");
    }
    return mapRowToMemory(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`saveMemory failed: ${cause.message}`, "INSERT INTO memories", cause);
  }
}

/**
 * Find memories relevant to a query string for a user.
 * Performs keyword LIKE search across memory content.
 * Returns only active memories, ordered by confidence DESC.
 *
 * @throws {QueryError} on database failure
 */
export async function findRelevantMemories(
  client: AgentDbClient,
  userId: string,
  query: string,
  limit: number = 20
): Promise<Memory[]> {
  // Extract meaningful keywords (ignore short words)
  const keywords = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  try {
    if (keywords.length === 0) {
      // Fallback: return highest-confidence active memories
      const result = await client.execute({
        sql: `SELECT * FROM memories
              WHERE user_id = ? AND is_active = 1
              ORDER BY confidence DESC, recall_count DESC
              LIMIT ?`,
        params: [userId, limit],
      });
      return result.rows.map((row) => mapRowToMemory(toDbRow(row)));
    }

    // Build LIKE conditions for each keyword
    const conditions = keywords.map(() => "LOWER(content) LIKE ?").join(" OR ");
    const params: unknown[] = keywords.map((kw) => `%${kw}%`);
    params.push(userId, limit);

    const result = await client.execute({
      sql: `SELECT * FROM memories
            WHERE is_active = 1 AND user_id = ? AND (${conditions})
            ORDER BY confidence DESC, recall_count DESC
            LIMIT ?`,
      params: [userId, ...keywords.map((kw) => `%${kw}%`), limit],
    });
    return result.rows.map((row) => mapRowToMemory(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findRelevantMemories failed for user ${userId}: ${cause.message}`, "SELECT * FROM memories WHERE ...", cause);
  }
}

/**
 * Find all active memories for a user in a specific category.
 *
 * @throws {QueryError} on database failure
 */
export async function findByCategory(
  client: AgentDbClient,
  userId: string,
  category: MemoryCategory
): Promise<Memory[]> {
  try {
    const result = await client.execute({
      sql: `SELECT * FROM memories
            WHERE user_id = ? AND category = ? AND is_active = 1
            ORDER BY confidence DESC`,
      params: [userId, category],
    });
    return result.rows.map((row) => mapRowToMemory(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findByCategory failed for user ${userId}, category ${category}: ${cause.message}`, "SELECT * FROM memories WHERE category = ?", cause);
  }
}

/**
 * Find a similar memory (same user, category, approximate content).
 * Used to detect contradictions before inserting a new memory.
 *
 * @throws {QueryError} on database failure
 */
export async function findSimilar(
  client: AgentDbClient,
  userId: string,
  category: MemoryCategory,
  content: string
): Promise<Memory | null> {
  // Look for active memories in same category with significant content overlap
  const keywords = content
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3); // Use first 3 meaningful keywords

  if (keywords.length === 0) return null;

  try {
    const conditions = keywords.map(() => "LOWER(content) LIKE ?").join(" OR ");
    const params: unknown[] = [...keywords.map((kw) => `%${kw}%`), userId, category];

    const result = await client.execute({
      sql: `SELECT * FROM memories
            WHERE (${conditions}) AND user_id = ? AND category = ? AND is_active = 1
            ORDER BY confidence DESC
            LIMIT 1`,
      params,
    });

    if (result.rows.length === 0) return null;
    return mapRowToMemory(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findSimilar failed: ${cause.message}`, "SELECT * FROM memories WHERE content LIKE ?", cause);
  }
}

/**
 * Update the confidence score for a memory.
 * Value is clamped to [0.0, 1.0].
 *
 * @throws {QueryError} on database failure
 */
export async function updateConfidence(
  client: AgentDbClient,
  memoryId: string,
  confidence: number
): Promise<void> {
  const clamped = Math.max(0, Math.min(1, confidence));
  const now = new Date().toISOString();

  try {
    await client.execute({
      sql: "UPDATE memories SET confidence = ?, updated_at = ? WHERE id = ?",
      params: [clamped, now, memoryId],
    });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`updateConfidence failed for memory ${memoryId}: ${cause.message}`, "UPDATE memories SET confidence = ?", cause);
  }
}

/**
 * Mark a memory as recalled (update last_recalled_at and increment recall_count).
 *
 * @throws {QueryError} on database failure
 */
export async function markRecalled(
  client: AgentDbClient,
  memoryId: string
): Promise<void> {
  const now = new Date().toISOString();

  try {
    await client.execute({
      sql: `UPDATE memories
            SET last_recalled_at = ?, recall_count = recall_count + 1, updated_at = ?
            WHERE id = ?`,
      params: [now, now, memoryId],
    });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`markRecalled failed for memory ${memoryId}: ${cause.message}`, "UPDATE memories SET last_recalled_at = ?", cause);
  }
}

/**
 * Soft-delete a memory by setting is_active = 0.
 * The record is retained for audit purposes.
 *
 * @throws {QueryError} on database failure
 */
export async function deleteMemory(
  client: AgentDbClient,
  memoryId: string
): Promise<void> {
  const now = new Date().toISOString();

  try {
    await client.execute({
      sql: "UPDATE memories SET is_active = 0, updated_at = ? WHERE id = ?",
      params: [now, memoryId],
    });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`deleteMemory failed for memory ${memoryId}: ${cause.message}`, "UPDATE memories SET is_active = 0", cause);
  }
}
