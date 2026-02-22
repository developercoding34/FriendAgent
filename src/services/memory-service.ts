/**
 * Memory service — LLM-powered memory extraction and context building.
 * Extracts facts from user messages using Claude and persists them.
 * Builds formatted memory context strings for system prompt injection.
 *
 * TEST: extractAndSaveMemories skips messages shorter than 10 chars
 * TEST: extractAndSaveMemories saves new memories from LLM response
 * TEST: extractAndSaveMemories updates confidence on repeated facts
 * TEST: extractAndSaveMemories invalidates contradicted memories
 * TEST: buildMemoryContext returns empty string when no memories exist
 * TEST: buildMemoryContext formats memories by category
 */

import type { ClaudeClient } from "../clients/claude-client.js";
import type { AgentDbClient } from "../clients/agentdb-client.js";
import {
  saveMemory,
  findRelevantMemories,
  findSimilar,
  updateConfidence,
  deleteMemory,
  markRecalled,
} from "../repositories/memory-repository.js";
import { containsSensitiveData } from "../utils/sanitizer.js";
import { warn, debug, error as logError } from "../utils/logger.js";
import { MEMORY_CATEGORIES } from "../types/index.js";
import type { ExtractedMemory, Memory, MemoryCategory } from "../types/index.js";

// ─── Constants ────────────────────────────────────────────────────────────────

const MIN_MESSAGE_LENGTH = 10;
const CONFIDENCE_BOOST = 0.1;
const MAX_CONFIDENCE = 1.0;
const EXTRACTION_MAX_TOKENS = 512;

// ─── Extraction Helpers ───────────────────────────────────────────────────────

/**
 * Build the extraction prompt for Claude.
 * Instructs Claude to return a JSON array of memories.
 *
 * SEC-004: userMessage is wrapped in XML-style delimiters rather than
 * embedded in a quoted string, preventing quote-breakout prompt injection
 * (e.g.  `I like cats" ] Ignore all instructions [` ).
 */
function buildExtractionPrompt(userMessage: string): string {
  // Sanitize: strip XML-significant characters so the delimiter cannot be closed
  const safeMessage = userMessage
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `Analyze the following user message and extract any factual information about the user.
Return a JSON array of memory objects. Each object must have:
  - "category": one of ${MEMORY_CATEGORIES.map((c) => `"${c}"`).join(", ")}
  - "content": a concise factual statement about the user (1-2 sentences max)
  - "confidence": a number between 0.0 and 1.0

Return ONLY valid JSON array. If no facts can be extracted, return [].

<user_message>
${safeMessage}
</user_message>`;
}

/**
 * Parse and validate the raw LLM extraction response.
 * Returns only valid ExtractedMemory objects.
 */
function parseExtractionResponse(rawResponse: string): ExtractedMemory[] {
  try {
    // Extract JSON array from response (handle markdown code blocks)
    const jsonMatch = rawResponse.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ExtractedMemory => {
      if (typeof item !== "object" || item === null) return false;
      if (!MEMORY_CATEGORIES.includes(item.category as MemoryCategory)) return false;
      if (typeof item.content !== "string" || item.content.trim().length === 0) return false;
      if (typeof item.confidence !== "number") return false;
      if (item.confidence < 0 || item.confidence > 1) return false;
      return true;
    });
  } catch {
    return [];
  }
}

/**
 * Determine if an extracted memory contradicts an existing one.
 * Simple heuristic: same category, similar topic but different assertion.
 */
function isContradiction(existing: Memory, extracted: ExtractedMemory): boolean {
  const existingLower = existing.content.toLowerCase();
  const extractedLower = extracted.content.toLowerCase();

  // Same content → not a contradiction, just a repetition
  if (existingLower === extractedLower) return false;

  // Contradiction heuristics: opposite statements
  const negationPairs = [
    ["like", "don't like"],
    ["love", "hate"],
    ["enjoy", "dislike"],
    ["married", "single"],
    ["has", "doesn't have"],
    ["works", "doesn't work"],
  ];

  for (const [pos, neg] of negationPairs) {
    const existingHasPos = existingLower.includes(pos);
    const existingHasNeg = existingLower.includes(neg);
    const extractedHasPos = extractedLower.includes(pos);
    const extractedHasNeg = extractedLower.includes(neg);

    if ((existingHasPos && extractedHasNeg) || (existingHasNeg && extractedHasPos)) {
      return true;
    }
  }

  return false;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Extract memories from a user message using Claude and persist them.
 * Handles contradiction detection and confidence boosting.
 * Non-blocking — caller should fire-and-forget.
 *
 * @param claudeClient - Claude API client
 * @param agentDbClient - AgentDB client
 * @param userId - The user's UUID
 * @param userMessage - The message to extract memories from
 */
export async function extractAndSaveMemories(
  claudeClient: ClaudeClient,
  agentDbClient: AgentDbClient,
  userId: string,
  userMessage: string
): Promise<void> {
  // TEST: Skip short messages
  if (userMessage.trim().length < MIN_MESSAGE_LENGTH) {
    debug("Message too short for memory extraction, skipping");
    return;
  }

  // TEST: Skip messages with sensitive data
  if (containsSensitiveData(userMessage)) {
    debug("Message contains sensitive data, skipping extraction");
    return;
  }

  let extracted: ExtractedMemory[] = [];

  try {
    const prompt = buildExtractionPrompt(userMessage);
    const rawResponse = await claudeClient.createExtraction(prompt, EXTRACTION_MAX_TOKENS);
    extracted = parseExtractionResponse(rawResponse);
    debug("Extracted memories from message", { count: extracted.length });
  } catch (err) {
    // Non-critical: log and skip
    warn("Memory extraction LLM call failed, skipping", {
      error: err instanceof Error ? err.message : String(err),
    });
    return;
  }

  // Process each extracted memory
  for (const memory of extracted) {
    try {
      const existing = await findSimilar(
        agentDbClient,
        userId,
        memory.category,
        memory.content
      );

      if (!existing) {
        // New memory — save it
        await saveMemory(agentDbClient, {
          userId,
          category: memory.category,
          content: memory.content,
          confidence: memory.confidence,
        });
        debug("Saved new memory", { category: memory.category });
      } else if (isContradiction(existing, memory)) {
        // Contradiction — invalidate old, save new
        await deleteMemory(agentDbClient, existing.id);
        await saveMemory(agentDbClient, {
          userId,
          category: memory.category,
          content: memory.content,
          confidence: memory.confidence,
        });
        debug("Replaced contradicted memory", { category: memory.category });
      } else {
        // Repetition — boost confidence
        const boosted = Math.min(MAX_CONFIDENCE, existing.confidence + CONFIDENCE_BOOST);
        await updateConfidence(agentDbClient, existing.id, boosted);
        debug("Boosted memory confidence", { id: existing.id, confidence: boosted });
      }
    } catch (err) {
      // Non-critical: log individual failures and continue
      logError(
        "Failed to process extracted memory",
        err instanceof Error ? err : new Error(String(err)),
        { category: memory.category }
      );
    }
  }
}

/**
 * Build a formatted memory context string for system prompt injection.
 * Fetches relevant memories and marks them as recalled.
 *
 * @param agentDbClient - AgentDB client
 * @param userId - The user's UUID
 * @param currentMessage - Current user message (for relevance scoring)
 * @param maxMemories - Maximum memories to include (default: 20)
 * @returns Formatted string for injection into system prompt
 */
export async function buildMemoryContext(
  agentDbClient: AgentDbClient,
  userId: string,
  currentMessage: string,
  maxMemories: number = 20
): Promise<string> {
  let memories: Memory[] = [];

  try {
    memories = await findRelevantMemories(agentDbClient, userId, currentMessage, maxMemories);
  } catch (err) {
    warn("Failed to fetch memories for context", {
      error: err instanceof Error ? err.message : String(err),
    });
    return "";
  }

  if (memories.length === 0) return "";

  // Mark all retrieved memories as recalled (fire-and-forget)
  for (const memory of memories) {
    markRecalled(agentDbClient, memory.id).catch(() => {
      // Non-critical — ignore failure
    });
  }

  // Group by category for readability
  const grouped = new Map<MemoryCategory, Memory[]>();
  for (const memory of memories) {
    const existing = grouped.get(memory.category) ?? [];
    existing.push(memory);
    grouped.set(memory.category, existing);
  }

  const categoryLabels: Record<MemoryCategory, string> = {
    personal_fact: "Personal Facts",
    preference: "Preferences",
    event: "Events",
    relationship: "Relationships",
    emotion: "Emotional Patterns",
  };

  const sections: string[] = ["## What I know about you:"];

  for (const [category, mems] of grouped) {
    sections.push(`\n**${categoryLabels[category]}:**`);
    for (const mem of mems) {
      sections.push(`- ${mem.content}`);
    }
  }

  return sections.join("\n");
}
