/**
 * User service — user lifecycle management.
 * Provides get-or-create semantics and preference management.
 *
 * TEST: getOrCreateUser returns existing user when found
 * TEST: getOrCreateUser creates a new user when not found
 * TEST: updateUserPreferences saves new key-value pairs
 */

import { randomUUID } from "crypto";
import type { AgentDbClient, DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { findById, create, update } from "../repositories/user-repository.js";
import { mapRowToUserPreference } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";
import { info, debug } from "../utils/logger.js";
import type { User, UserPreference, DbRow } from "../types/index.js";

function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Find an existing user by ID or create a new one.
 * Updates lastSeenAt on every access.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID (may be new or existing)
 * @param name - Optional display name for new user creation
 * @returns The found or newly created User entity
 * @throws {QueryError} on database failure
 */
export async function getOrCreateUser(
  agentDbClient: AgentDbClient,
  userId: string,
  name?: string
): Promise<User> {
  const now = new Date().toISOString();

  const existing = await findById(agentDbClient, userId);

  if (existing) {
    debug("Found existing user", { userId });
    // Update lastSeenAt
    return update(agentDbClient, userId, { lastSeenAt: now });
  }

  info("Creating new user", { userId, name });
  return create(agentDbClient, {
    id: userId,
    name: name ?? null,
    language: "tr",
  });
}

/**
 * Increment the total session count for a user.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID
 * @param currentCount - Current total session count
 * @throws {QueryError} on database failure
 */
export async function incrementSessionCount(
  agentDbClient: AgentDbClient,
  userId: string,
  currentCount: number
): Promise<void> {
  await update(agentDbClient, userId, {
    totalSessions: currentCount + 1,
    lastSeenAt: new Date().toISOString(),
  });
}

/**
 * Update or insert a user preference (upsert semantics).
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID
 * @param key - Preference key (e.g., "favorite_color")
 * @param value - Preference value
 * @throws {QueryError} on database failure
 */
export async function upsertPreference(
  agentDbClient: AgentDbClient,
  userId: string,
  key: string,
  value: string
): Promise<void> {
  const now = new Date().toISOString();
  const id = randomUUID();

  try {
    await agentDbClient.execute({
      sql: `INSERT INTO user_preferences (id, user_id, key, value, learned_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      params: [id, userId, key, value, now, now],
    });
    debug("Upserted user preference", { userId, key });
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`upsertPreference failed for user ${userId}, key ${key}: ${cause.message}`, "INSERT INTO user_preferences", cause);
  }
}

/**
 * Retrieve all preferences for a user.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID
 * @returns Array of UserPreference entities
 * @throws {QueryError} on database failure
 */
export async function getUserPreferences(
  agentDbClient: AgentDbClient,
  userId: string
): Promise<UserPreference[]> {
  try {
    const result = await agentDbClient.execute({
      sql: "SELECT * FROM user_preferences WHERE user_id = ? ORDER BY updated_at DESC",
      params: [userId],
    });
    return result.rows.map((row) => mapRowToUserPreference(toDbRow(row)));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`getUserPreferences failed for user ${userId}: ${cause.message}`, "SELECT * FROM user_preferences WHERE user_id = ?", cause);
  }
}

/**
 * Update user display name.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - User UUID
 * @param name - New display name
 * @throws {QueryError} on database failure
 */
export async function updateUserName(
  agentDbClient: AgentDbClient,
  userId: string,
  name: string
): Promise<User> {
  return update(agentDbClient, userId, { name });
}
