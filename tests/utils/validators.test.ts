/**
 * Tests for src/utils/validators.ts
 * Red-Green-Refactor: London School TDD
 */

import { describe, it, expect } from "vitest";
import {
  validateUserInput,
  validateUserId,
  validateConfidence,
  isValidMemoryCategory,
  isValidEmotionType,
  isValidMessageRole,
  isValidUUID,
  validateIntensity,
  validatePreferenceKey,
  validateLanguageCode,
  isExtractable,
} from "../../src/utils/validators.js";
import { ValidationError } from "../../src/utils/errors.js";

// ─── validateUserInput ────────────────────────────────────────────────────────

describe("validateUserInput()", () => {
  it("throws ValidationError on empty string", () => {
    expect(() => validateUserInput("")).toThrow(ValidationError);
  });

  it("throws ValidationError on whitespace-only string", () => {
    expect(() => validateUserInput("   ")).toThrow(ValidationError);
  });

  it("throws ValidationError when input exceeds 10_000 characters", () => {
    const long = "a".repeat(10_001);
    expect(() => validateUserInput(long)).toThrow(ValidationError);
  });

  it("returns trimmed input for a valid message", () => {
    const result = validateUserInput("  Hello, world!  ");
    expect(result).toBe("Hello, world!");
  });

  it("returns input exactly at 10_000 characters without throwing", () => {
    const exact = "a".repeat(10_000);
    expect(() => validateUserInput(exact)).not.toThrow();
  });

  it("ValidationError has field 'content'", () => {
    try {
      validateUserInput("");
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).field).toBe("content");
    }
  });
});

// ─── validateUserId ───────────────────────────────────────────────────────────

describe("validateUserId()", () => {
  it("throws ValidationError on empty userId", () => {
    expect(() => validateUserId("")).toThrow(ValidationError);
  });

  it("throws ValidationError on whitespace-only userId", () => {
    expect(() => validateUserId("   ")).toThrow(ValidationError);
  });

  it("returns trimmed userId for valid input", () => {
    expect(validateUserId("  user-123  ")).toBe("user-123");
  });

  it("accepts UUID format", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    expect(validateUserId(uuid)).toBe(uuid);
  });

  it("ValidationError has field 'userId'", () => {
    try {
      validateUserId("");
    } catch (e) {
      expect((e as ValidationError).field).toBe("userId");
    }
  });
});

// ─── validateConfidence ───────────────────────────────────────────────────────

describe("validateConfidence()", () => {
  it("throws for values below 0", () => {
    expect(() => validateConfidence(-0.1)).toThrow(ValidationError);
  });

  it("throws for values above 1", () => {
    expect(() => validateConfidence(1.1)).toThrow(ValidationError);
  });

  it("throws for NaN", () => {
    expect(() => validateConfidence(NaN)).toThrow(ValidationError);
  });

  it("returns 0.0 without throwing", () => {
    expect(validateConfidence(0)).toBe(0);
  });

  it("returns 1.0 without throwing", () => {
    expect(validateConfidence(1)).toBe(1);
  });

  it("returns mid-range value unchanged", () => {
    expect(validateConfidence(0.75)).toBe(0.75);
  });

  it("ValidationError has field 'confidence'", () => {
    try {
      validateConfidence(-1);
    } catch (e) {
      expect((e as ValidationError).field).toBe("confidence");
    }
  });
});

// ─── validateIntensity ────────────────────────────────────────────────────────

describe("validateIntensity()", () => {
  it("throws for values below 0", () => {
    expect(() => validateIntensity(-0.01)).toThrow(ValidationError);
  });

  it("throws for values above 1", () => {
    expect(() => validateIntensity(1.5)).toThrow(ValidationError);
  });

  it("accepts boundary values 0 and 1", () => {
    expect(validateIntensity(0)).toBe(0);
    expect(validateIntensity(1)).toBe(1);
  });
});

// ─── isValidMemoryCategory ────────────────────────────────────────────────────

describe("isValidMemoryCategory()", () => {
  it("returns true for 'personal_fact'", () => {
    expect(isValidMemoryCategory("personal_fact")).toBe(true);
  });

  it("returns true for 'preference'", () => {
    expect(isValidMemoryCategory("preference")).toBe(true);
  });

  it("returns true for 'event'", () => {
    expect(isValidMemoryCategory("event")).toBe(true);
  });

  it("returns true for 'relationship'", () => {
    expect(isValidMemoryCategory("relationship")).toBe(true);
  });

  it("returns true for 'emotion'", () => {
    expect(isValidMemoryCategory("emotion")).toBe(true);
  });

  it("returns false for unknown category", () => {
    expect(isValidMemoryCategory("unknown")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isValidMemoryCategory("")).toBe(false);
  });

  it("is case-sensitive — 'Personal_Fact' is invalid", () => {
    expect(isValidMemoryCategory("Personal_Fact")).toBe(false);
  });
});

// ─── isValidEmotionType ───────────────────────────────────────────────────────

describe("isValidEmotionType()", () => {
  const validEmotions = ["happy", "sad", "angry", "anxious", "neutral", "excited"];

  for (const emotion of validEmotions) {
    it(`returns true for '${emotion}'`, () => {
      expect(isValidEmotionType(emotion)).toBe(true);
    });
  }

  it("returns false for invalid emotion", () => {
    expect(isValidEmotionType("bored")).toBe(false);
  });
});

// ─── isValidMessageRole ───────────────────────────────────────────────────────

describe("isValidMessageRole()", () => {
  it("returns true for 'user'", () => {
    expect(isValidMessageRole("user")).toBe(true);
  });

  it("returns true for 'assistant'", () => {
    expect(isValidMessageRole("assistant")).toBe(true);
  });

  it("returns false for 'system'", () => {
    expect(isValidMessageRole("system")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isValidMessageRole("")).toBe(false);
  });
});

// ─── isValidUUID ──────────────────────────────────────────────────────────────

describe("isValidUUID()", () => {
  it("returns true for a valid UUID v4", () => {
    expect(isValidUUID("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
  });

  it("returns false for an empty string", () => {
    expect(isValidUUID("")).toBe(false);
  });

  it("returns false for a non-UUID string", () => {
    expect(isValidUUID("not-a-uuid")).toBe(false);
  });

  it("returns false for UUID v1 variant (version digit not 4)", () => {
    expect(isValidUUID("550e8400-e29b-11d4-a716-446655440000")).toBe(false);
  });
});

// ─── validatePreferenceKey ────────────────────────────────────────────────────

describe("validatePreferenceKey()", () => {
  it("throws for empty key", () => {
    expect(() => validatePreferenceKey("")).toThrow(ValidationError);
  });

  it("throws for key with special characters", () => {
    expect(() => validatePreferenceKey("my-key!")).toThrow(ValidationError);
  });

  it("returns valid key unchanged", () => {
    expect(validatePreferenceKey("theme_color")).toBe("theme_color");
  });
});

// ─── validateLanguageCode ─────────────────────────────────────────────────────

describe("validateLanguageCode()", () => {
  it("returns lowercase 'tr' for 'TR'", () => {
    expect(validateLanguageCode("TR")).toBe("tr");
  });

  it("throws for invalid code (3 letters)", () => {
    expect(() => validateLanguageCode("eng")).toThrow(ValidationError);
  });

  it("throws for empty string", () => {
    expect(() => validateLanguageCode("")).toThrow(ValidationError);
  });
});

// ─── isExtractable ────────────────────────────────────────────────────────────

describe("isExtractable()", () => {
  it("returns false for short message under 10 chars", () => {
    expect(isExtractable("Hi")).toBe(false);
  });

  it("returns true for message with exactly 10 chars", () => {
    expect(isExtractable("1234567890")).toBe(true);
  });

  it("returns true for normal message", () => {
    expect(isExtractable("I love programming in TypeScript!")).toBe(true);
  });

  it("returns false for whitespace-only short string", () => {
    expect(isExtractable("   ")).toBe(false);
  });
});
