/**
 * Tests for src/services/memory-service.ts
 * Red-Green-Refactor: London School TDD
 * All external dependencies (ClaudeClient, AgentDbClient, repositories) are mocked.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildMemoryContext, extractAndSaveMemories } from "../../src/services/memory-service.js";
import type { ClaudeClient } from "../../src/clients/claude-client.js";
import type { AgentDbClient } from "../../src/clients/agentdb-client.js";
import type { Memory } from "../../src/types/index.js";

// ─── Mock repository imports ──────────────────────────────────────────────────

vi.mock("../../src/repositories/memory-repository.js", () => ({
  findRelevantMemories: vi.fn(),
  saveMemory: vi.fn(),
  findSimilar: vi.fn(),
  updateConfidence: vi.fn(),
  deleteMemory: vi.fn(),
  markRecalled: vi.fn(),
}));

import {
  findRelevantMemories,
  saveMemory,
  findSimilar,
  updateConfidence,
  deleteMemory,
  markRecalled,
} from "../../src/repositories/memory-repository.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeMemory(category: string, content: string, id = "mem-001"): Memory {
  return {
    id,
    userId: "user-123",
    category: category as Memory["category"],
    content,
    sourceMessageId: null,
    confidence: 0.9,
    isActive: true,
    learnedAt: "2024-01-01T00:00:00Z",
    lastRecalledAt: null,
    recallCount: 0,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z",
  };
}

function makeMockClaudeClient(extractionResponse: string): ClaudeClient {
  return {
    createMessage: vi.fn(),
    createExtraction: vi.fn().mockResolvedValue(extractionResponse),
  } as unknown as ClaudeClient;
}

function makeMockDbClient(): AgentDbClient {
  return {
    execute: vi.fn(),
  } as unknown as AgentDbClient;
}

// ─── buildMemoryContext ───────────────────────────────────────────────────────

describe("buildMemoryContext()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty string when no memories exist", async () => {
    vi.mocked(findRelevantMemories).mockResolvedValue([]);

    const db = makeMockDbClient();
    const result = await buildMemoryContext(db, "user-123", "Hello");
    expect(result).toBe("");
  });

  it("returns formatted context when memories exist", async () => {
    vi.mocked(findRelevantMemories).mockResolvedValue([
      makeMemory("personal_fact", "User's name is Alice"),
    ]);
    vi.mocked(markRecalled).mockResolvedValue(undefined as any);

    const db = makeMockDbClient();
    const result = await buildMemoryContext(db, "user-123", "Hello");
    expect(result).toContain("What I know about you");
    expect(result).toContain("User's name is Alice");
  });

  it("groups memories by category", async () => {
    vi.mocked(findRelevantMemories).mockResolvedValue([
      makeMemory("personal_fact", "Name is Alice", "m1"),
      makeMemory("preference", "Loves coffee", "m2"),
    ]);
    vi.mocked(markRecalled).mockResolvedValue(undefined as any);

    const db = makeMockDbClient();
    const result = await buildMemoryContext(db, "user-123", "Hello");
    expect(result).toContain("Personal Facts");
    expect(result).toContain("Preferences");
    expect(result).toContain("Name is Alice");
    expect(result).toContain("Loves coffee");
  });

  it("calls markRecalled for each retrieved memory", async () => {
    vi.mocked(findRelevantMemories).mockResolvedValue([
      makeMemory("personal_fact", "Fact A", "m1"),
      makeMemory("event", "Event B", "m2"),
    ]);
    vi.mocked(markRecalled).mockResolvedValue(undefined as any);

    const db = makeMockDbClient();
    await buildMemoryContext(db, "user-123", "Hello");
    expect(markRecalled).toHaveBeenCalledTimes(2);
  });

  it("returns empty string when findRelevantMemories throws", async () => {
    vi.mocked(findRelevantMemories).mockRejectedValue(new Error("DB error"));

    const db = makeMockDbClient();
    const result = await buildMemoryContext(db, "user-123", "Hello");
    expect(result).toBe("");
  });

  it("passes maxMemories to findRelevantMemories", async () => {
    vi.mocked(findRelevantMemories).mockResolvedValue([]);

    const db = makeMockDbClient();
    await buildMemoryContext(db, "user-123", "Hello", 5);
    expect(findRelevantMemories).toHaveBeenCalledWith(db, "user-123", "Hello", 5);
  });
});

// ─── extractAndSaveMemories ───────────────────────────────────────────────────

describe("extractAndSaveMemories()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips messages shorter than 10 characters", async () => {
    const claude = makeMockClaudeClient("[]");
    const db = makeMockDbClient();

    await extractAndSaveMemories(claude, db, "user-123", "Hi");
    expect(claude.createExtraction).not.toHaveBeenCalled();
  });

  it("skips messages with exactly 9 characters", async () => {
    const claude = makeMockClaudeClient("[]");
    const db = makeMockDbClient();

    await extractAndSaveMemories(claude, db, "user-123", "123456789");
    expect(claude.createExtraction).not.toHaveBeenCalled();
  });

  it("processes messages with 10+ characters", async () => {
    const claude = makeMockClaudeClient("[]");
    const db = makeMockDbClient();

    // Use a safe string without sensitive-data patterns
    await extractAndSaveMemories(claude, db, "user-123", "I like reading books");
    expect(claude.createExtraction).toHaveBeenCalled();
  });

  it("saves a new memory when Claude returns valid extraction", async () => {
    const extraction = JSON.stringify([
      { category: "personal_fact", content: "User is a developer", confidence: 0.9 },
    ]);
    const claude = makeMockClaudeClient(extraction);
    const db = makeMockDbClient();

    vi.mocked(findSimilar).mockResolvedValue(null);
    vi.mocked(saveMemory).mockResolvedValue(makeMemory("personal_fact", "User is a developer"));

    await extractAndSaveMemories(claude, db, "user-123", "I work as a software developer");
    expect(saveMemory).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        category: "personal_fact",
        content: "User is a developer",
        confidence: 0.9,
      })
    );
  });

  it("boosts confidence on repeated similar memory", async () => {
    const extraction = JSON.stringify([
      { category: "preference", content: "Loves coffee", confidence: 0.8 },
    ]);
    const claude = makeMockClaudeClient(extraction);
    const db = makeMockDbClient();

    const existing = makeMemory("preference", "Loves coffee");
    existing.confidence = 0.85;

    vi.mocked(findSimilar).mockResolvedValue(existing);
    vi.mocked(updateConfidence).mockResolvedValue(undefined as any);

    await extractAndSaveMemories(claude, db, "user-123", "I love drinking coffee every morning");
    expect(updateConfidence).toHaveBeenCalledWith(db, existing.id, expect.any(Number));
  });

  it("replaces contradicted memory with new one", async () => {
    // Use negation pair that matches isContradiction() heuristic: "love" / "hate"
    const extraction = JSON.stringify([
      { category: "preference", content: "User hate coffee", confidence: 0.85 },
    ]);
    const claude = makeMockClaudeClient(extraction);
    const db = makeMockDbClient();

    const existing = makeMemory("preference", "User love coffee");
    vi.mocked(findSimilar).mockResolvedValue(existing);
    vi.mocked(deleteMemory).mockResolvedValue(undefined as any);
    vi.mocked(saveMemory).mockResolvedValue(makeMemory("preference", "User hate coffee"));

    await extractAndSaveMemories(
      claude,
      db,
      "user-123",
      "Actually I hate coffee, I prefer tea now"
    );
    // Both deleteMemory and saveMemory must be called for contradiction handling
    expect(deleteMemory).toHaveBeenCalledTimes(1);
    expect(saveMemory).toHaveBeenCalledTimes(1);
  });

  it("handles empty JSON array from Claude — no saves", async () => {
    const claude = makeMockClaudeClient("[]");
    const db = makeMockDbClient();

    await extractAndSaveMemories(claude, db, "user-123", "Just chatting today!");
    expect(saveMemory).not.toHaveBeenCalled();
  });

  it("gracefully handles Claude API failure without throwing", async () => {
    const claude = {
      createMessage: vi.fn(),
      createExtraction: vi.fn().mockRejectedValue(new Error("API timeout")),
    } as unknown as ClaudeClient;
    const db = makeMockDbClient();

    // Should not throw
    await expect(
      extractAndSaveMemories(claude, db, "user-123", "I am a software engineer")
    ).resolves.toBeUndefined();
  });

  it("skips messages containing sensitive data (email)", async () => {
    const claude = makeMockClaudeClient("[]");
    const db = makeMockDbClient();

    await extractAndSaveMemories(
      claude,
      db,
      "user-123",
      "My email is alice@example.com please remember"
    );
    expect(claude.createExtraction).not.toHaveBeenCalled();
  });

  it("parses extraction response wrapped in markdown code block", async () => {
    const wrappedJson =
      "```json\n[{\"category\":\"personal_fact\",\"content\":\"User loves reading\",\"confidence\":0.8}]\n```";
    const claude = makeMockClaudeClient(wrappedJson);
    const db = makeMockDbClient();

    vi.mocked(findSimilar).mockResolvedValue(null);
    vi.mocked(saveMemory).mockResolvedValue(
      makeMemory("personal_fact", "User loves reading")
    );

    await extractAndSaveMemories(
      claude,
      db,
      "user-123",
      "I absolutely love reading science fiction books"
    );
    expect(saveMemory).toHaveBeenCalled();
  });
});
