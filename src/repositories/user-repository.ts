/**
 * User repository — CRUD operations for the `users` table.
 * All methods receive the AgentDbClient as a parameter (dependency injection).
 *
 * TEST: findById returns null for non-existent user
 * TEST: findByName returns null when no match
 * TEST: create persists a new user with generated UUID
 * TEST: update modifies only the provided fields
 */

import { randomUUID } from "crypto";
import type { AgentDbClient, DbRow as ClientDbRow } from "../clients/agentdb-client.js";
import { mapRowToUser } from "../utils/mappers.js";
import { QueryError } from "../utils/errors.js";
import { debug } from "../utils/logger.js";
import type { User, DbRow } from "../types/index.js";

/** Cast AgentDB client rows to the mapper-compatible DbRow type */
function toDbRow(row: ClientDbRow): DbRow {
  return row as unknown as DbRow;
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface CreateUserDto {
  id?: string;
  name?: string | null;
  language?: string;
}

export interface UpdateUserDto {
  name?: string | null;
  language?: string;
  lastSeenAt?: string;
  totalSessions?: number;
}

// ─── Repository Methods ───────────────────────────────────────────────────────

/**
 * Find a user by their UUID.
 * Returns null if not found.
 *
 * @throws {QueryError} on database failure
 */
export async function findById(
  client: AgentDbClient,
  userId: string
): Promise<User | null> {
  try {
    const result = await client.execute({
      sql: "SELECT * FROM users WHERE id = ?",
      params: [userId],
    });
    if (result.rows.length === 0) return null;
    return mapRowToUser(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findById failed for user ${userId}: ${cause.message}`, "SELECT * FROM users WHERE id = ?", cause);
  }
}

/**
 * Find a user by their display name (case-insensitive exact match).
 * Returns null if not found.
 *
 * @throws {QueryError} on database failure
 */
export async function findByName(
  client: AgentDbClient,
  name: string
): Promise<User | null> {
  try {
    const result = await client.execute({
      sql: "SELECT * FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1",
      params: [name],
    });
    if (result.rows.length === 0) return null;
    return mapRowToUser(toDbRow(result.rows[0]));
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`findByName failed for name '${name}': ${cause.message}`, "SELECT * FROM users WHERE name = ?", cause);
  }
}

/**
 * Create a new user record.
 *
 * @throws {QueryError} on database failure
 */
export async function create(
  client: AgentDbClient,
  dto: CreateUserDto
): Promise<User> {
  const id = dto.id ?? randomUUID();
  const now = new Date().toISOString();
  const language = dto.language ?? "tr";

  debug("Creating user", { id, name: dto.name });

  try {
    await client.execute({
      sql: `INSERT INTO users (id, name, language, first_seen_at, last_seen_at, total_sessions, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      params: [id, dto.name ?? null, language, now, now, now, now],
    });

    const user = await findById(client, id);
    if (!user) {
      throw new QueryError("User not found after insert", "INSERT INTO users");
    }
    return user;
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`create user failed: ${cause.message}`, "INSERT INTO users", cause);
  }
}

/**
 * Update user fields by ID.
 * Only provided fields are updated; updatedAt is always refreshed.
 *
 * @throws {QueryError} on database failure or user not found
 */
export async function update(
  client: AgentDbClient,
  userId: string,
  updates: UpdateUserDto
): Promise<User> {
  const now = new Date().toISOString();
  const setClauses: string[] = ["updated_at = ?"];
  const params: unknown[] = [now];

  if (updates.name !== undefined) {
    setClauses.push("name = ?");
    params.push(updates.name);
  }
  if (updates.language !== undefined) {
    setClauses.push("language = ?");
    params.push(updates.language);
  }
  if (updates.lastSeenAt !== undefined) {
    setClauses.push("last_seen_at = ?");
    params.push(updates.lastSeenAt);
  }
  if (updates.totalSessions !== undefined) {
    setClauses.push("total_sessions = ?");
    params.push(updates.totalSessions);
  }

  params.push(userId);

  try {
    await client.execute({
      sql: `UPDATE users SET ${setClauses.join(", ")} WHERE id = ?`,
      params,
    });

    const user = await findById(client, userId);
    if (!user) {
      throw new QueryError(`User ${userId} not found after update`, "UPDATE users");
    }
    return user;
  } catch (err) {
    if (err instanceof QueryError) throw err;
    const cause = err instanceof Error ? err : new Error(String(err));
    throw new QueryError(`update user failed for ${userId}: ${cause.message}`, "UPDATE users", cause);
  }
}
