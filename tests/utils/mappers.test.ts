/**
 * Tests for src/utils/mappers.ts
 * Red-Green-Refactor: London School TDD
 */

import { describe, it, expect } from "vitest";
import {
  mapRowToUser,
  mapRowToSession,
  mapRowToMessage,
  mapRowToMemory,
  mapRowToUserPreference,
  mapRowToEmotionalState,
} from "../../src/utils/mappers.js";

// ─── mapRowToUser ─────────────────────────────────────────────────────────────

describe("mapRowToUser()", () => {
  it("maps a complete row to User entity", () => {
    const row = {
      id: "user-123",
      name: "Alice",
      language: "en",
      first_seen_at: "2024-01-01T00:00:00Z",
      last_seen_at: "2024-06-01T00:00:00Z",
      total_sessions: 5,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-06-01T00:00:00Z",
    };

    const user = mapRowToUser(row);

    expect(user.id).toBe("user-123");
    expect(user.name).toBe("Alice");
    expect(user.language).toBe("en");
    expect(user.firstSeenAt).toBe("2024-01-01T00:00:00Z");
    expect(user.lastSeenAt).toBe("2024-06-01T00:00:00Z");
    expect(user.totalSessions).toBe(5);
    expect(user.createdAt).toBe("2024-01-01T00:00:00Z");
    expect(user.updatedAt).toBe("2024-06-01T00:00:00Z");
  });

  it("uses 'tr' as default language when language column is null", () => {
    const row = {
      id: "u1",
      name: null,
      language: null,
      first_seen_at: "2024-01-01",
      last_seen_at: "2024-01-01",
      total_sessions: 0,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    const user = mapRowToUser(row);
    expect(user.language).toBe("tr");
  });

  it("sets name to null when name column is null", () => {
    const row = {
      id: "u2",
      name: null,
      language: "tr",
      first_seen_at: "2024-01-01",
      last_seen_at: "2024-01-01",
      total_sessions: 0,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    const user = mapRowToUser(row);
    expect(user.name).toBeNull();
  });

  it("sets totalSessions to 0 when column is null", () => {
    const row = {
      id: "u3",
      name: null,
      language: "tr",
      first_seen_at: "2024-01-01",
      last_seen_at: "2024-01-01",
      total_sessions: null,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    const user = mapRowToUser(row);
    expect(user.totalSessions).toBe(0);
  });
});

// ─── mapRowToSession ──────────────────────────────────────────────────────────

describe("mapRowToSession()", () => {
  it("maps a complete session row", () => {
    const row = {
      id: "session-abc",
      user_id: "user-123",
      started_at: "2024-01-01T10:00:00Z",
      ended_at: "2024-01-01T11:00:00Z",
      summary: "Nice chat about travel",
      message_count: 12,
      created_at: "2024-01-01T10:00:00Z",
    };

    const session = mapRowToSession(row);

    expect(session.id).toBe("session-abc");
    expect(session.userId).toBe("user-123");
    expect(session.startedAt).toBe("2024-01-01T10:00:00Z");
    expect(session.endedAt).toBe("2024-01-01T11:00:00Z");
    expect(session.summary).toBe("Nice chat about travel");
    expect(session.messageCount).toBe(12);
  });

  it("sets endedAt to null when column is null", () => {
    const row = {
      id: "session-xyz",
      user_id: "user-456",
      started_at: "2024-01-01T10:00:00Z",
      ended_at: null,
      summary: null,
      message_count: 0,
      created_at: "2024-01-01T10:00:00Z",
    };

    const session = mapRowToSession(row);
    expect(session.endedAt).toBeNull();
    expect(session.summary).toBeNull();
  });

  it("sets messageCount to 0 when column is null", () => {
    const row = {
      id: "s1",
      user_id: "u1",
      started_at: "2024-01-01",
      ended_at: null,
      summary: null,
      message_count: null,
      created_at: "2024-01-01",
    };

    const session = mapRowToSession(row);
    expect(session.messageCount).toBe(0);
  });
});

// ─── mapRowToMessage ──────────────────────────────────────────────────────────

describe("mapRowToMessage()", () => {
  it("maps a user message row correctly", () => {
    const row = {
      id: "msg-001",
      session_id: "session-abc",
      user_id: "user-123",
      role: "user",
      content: "Hello there!",
      timestamp: "2024-01-01T10:05:00Z",
      created_at: "2024-01-01T10:05:00Z",
    };

    const message = mapRowToMessage(row);

    expect(message.id).toBe("msg-001");
    expect(message.sessionId).toBe("session-abc");
    expect(message.userId).toBe("user-123");
    expect(message.role).toBe("user");
    expect(message.content).toBe("Hello there!");
    expect(message.timestamp).toBe("2024-01-01T10:05:00Z");
  });

  it("maps an assistant message row correctly", () => {
    const row = {
      id: "msg-002",
      session_id: "session-abc",
      user_id: "user-123",
      role: "assistant",
      content: "Hi! How are you?",
      timestamp: "2024-01-01T10:05:10Z",
      created_at: "2024-01-01T10:05:10Z",
    };

    const message = mapRowToMessage(row);
    expect(message.role).toBe("assistant");
  });
});

// ─── mapRowToMemory ───────────────────────────────────────────────────────────

describe("mapRowToMemory()", () => {
  it("maps a complete memory row to Memory entity", () => {
    const row = {
      id: "mem-001",
      user_id: "user-123",
      category: "personal_fact",
      content: "User's name is Alice",
      source_message_id: "msg-001",
      confidence: 0.9,
      is_active: 1,
      learned_at: "2024-01-01T10:00:00Z",
      last_recalled_at: "2024-06-01T10:00:00Z",
      recall_count: 3,
      created_at: "2024-01-01T10:00:00Z",
      updated_at: "2024-06-01T10:00:00Z",
    };

    const memory = mapRowToMemory(row);

    expect(memory.id).toBe("mem-001");
    expect(memory.userId).toBe("user-123");
    expect(memory.category).toBe("personal_fact");
    expect(memory.content).toBe("User's name is Alice");
    expect(memory.sourceMessageId).toBe("msg-001");
    expect(memory.confidence).toBe(0.9);
    expect(memory.isActive).toBe(true);
    expect(memory.recallCount).toBe(3);
  });

  it("converts is_active=1 to true", () => {
    const row = {
      id: "m1",
      user_id: "u1",
      category: "preference",
      content: "Likes coffee",
      source_message_id: null,
      confidence: 0.8,
      is_active: 1,
      learned_at: "2024-01-01",
      last_recalled_at: null,
      recall_count: 0,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    expect(mapRowToMemory(row).isActive).toBe(true);
  });

  it("converts is_active=0 to false", () => {
    const row = {
      id: "m2",
      user_id: "u1",
      category: "preference",
      content: "Likes tea",
      source_message_id: null,
      confidence: 0.5,
      is_active: 0,
      learned_at: "2024-01-01",
      last_recalled_at: null,
      recall_count: 0,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    expect(mapRowToMemory(row).isActive).toBe(false);
  });

  it("sets sourceMessageId to null when column is null", () => {
    const row = {
      id: "m3",
      user_id: "u1",
      category: "event",
      content: "Attended a concert",
      source_message_id: null,
      confidence: 0.7,
      is_active: 1,
      learned_at: "2024-01-01",
      last_recalled_at: null,
      recall_count: 0,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    expect(mapRowToMemory(row).sourceMessageId).toBeNull();
    expect(mapRowToMemory(row).lastRecalledAt).toBeNull();
  });

  it("sets confidence to 0 when column is null", () => {
    const row = {
      id: "m4",
      user_id: "u1",
      category: "emotion",
      content: "Feels happy",
      source_message_id: null,
      confidence: null,
      is_active: 1,
      learned_at: "2024-01-01",
      last_recalled_at: null,
      recall_count: null,
      created_at: "2024-01-01",
      updated_at: "2024-01-01",
    };

    expect(mapRowToMemory(row).confidence).toBe(0);
    expect(mapRowToMemory(row).recallCount).toBe(0);
  });
});

// ─── mapRowToUserPreference ───────────────────────────────────────────────────

describe("mapRowToUserPreference()", () => {
  it("maps a preference row correctly", () => {
    const row = {
      id: "pref-001",
      user_id: "user-123",
      key: "theme",
      value: "dark",
      learned_at: "2024-01-01T10:00:00Z",
      updated_at: "2024-06-01T10:00:00Z",
    };

    const pref = mapRowToUserPreference(row);

    expect(pref.id).toBe("pref-001");
    expect(pref.userId).toBe("user-123");
    expect(pref.key).toBe("theme");
    expect(pref.value).toBe("dark");
    expect(pref.learnedAt).toBe("2024-01-01T10:00:00Z");
  });
});

// ─── mapRowToEmotionalState ───────────────────────────────────────────────────

describe("mapRowToEmotionalState()", () => {
  it("maps an emotional state row correctly", () => {
    const row = {
      id: "emo-001",
      user_id: "user-123",
      session_id: "session-abc",
      emotion: "happy",
      intensity: 0.8,
      detected_at: "2024-01-01T10:05:00Z",
      source_message_id: "msg-001",
      created_at: "2024-01-01T10:05:00Z",
    };

    const state = mapRowToEmotionalState(row);

    expect(state.id).toBe("emo-001");
    expect(state.emotion).toBe("happy");
    expect(state.intensity).toBe(0.8);
    expect(state.sourceMessageId).toBe("msg-001");
  });

  it("sets sourceMessageId to null when column is null", () => {
    const row = {
      id: "emo-002",
      user_id: "u1",
      session_id: "s1",
      emotion: "neutral",
      intensity: 0.3,
      detected_at: "2024-01-01",
      source_message_id: null,
      created_at: "2024-01-01",
    };

    expect(mapRowToEmotionalState(row).sourceMessageId).toBeNull();
  });
});
