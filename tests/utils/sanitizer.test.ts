/**
 * Tests for src/utils/sanitizer.ts
 * Red-Green-Refactor: London School TDD
 */

import { describe, it, expect } from "vitest";
import {
  containsSensitiveData,
  redactForLogging,
  truncateForLog,
} from "../../src/utils/sanitizer.js";

// ─── containsSensitiveData ────────────────────────────────────────────────────

describe("containsSensitiveData()", () => {
  // Credit card numbers
  it("detects 16-digit credit card number", () => {
    expect(containsSensitiveData("My card is 4111 1111 1111 1111")).toBe(true);
  });

  it("detects credit card with dashes", () => {
    expect(containsSensitiveData("Card: 4111-1111-1111-1111")).toBe(true);
  });

  it("detects credit card without spaces", () => {
    expect(containsSensitiveData("4111111111111111")).toBe(true);
  });

  // Password patterns
  it("detects password= pattern", () => {
    expect(containsSensitiveData("password=supersecret123")).toBe(true);
  });

  it("detects password: pattern", () => {
    expect(containsSensitiveData("password: mypass")).toBe(true);
  });

  it("detects api_key= pattern", () => {
    expect(containsSensitiveData("api_key=sk-abc123")).toBe(true);
  });

  it("detects token= pattern", () => {
    expect(containsSensitiveData("token=bearer_abc")).toBe(true);
  });

  it("detects secret: pattern", () => {
    expect(containsSensitiveData("secret: mysecret")).toBe(true);
  });

  // Email addresses
  it("detects email address", () => {
    expect(containsSensitiveData("My email is user@example.com")).toBe(true);
  });

  // Phone numbers
  it("detects US phone number", () => {
    expect(containsSensitiveData("Call me at 555-867-5309")).toBe(true);
  });

  it("detects phone with country code", () => {
    expect(containsSensitiveData("Phone: +1 555 867 5309")).toBe(true);
  });

  // SSN
  it("detects US Social Security Number", () => {
    expect(containsSensitiveData("SSN: 123-45-6789")).toBe(true);
  });

  // Safe content
  it("returns false for safe text", () => {
    expect(containsSensitiveData("I love programming and coffee!")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(containsSensitiveData("")).toBe(false);
  });

  it("returns false for normal conversation text", () => {
    expect(containsSensitiveData("Today I went to the park with my dog")).toBe(false);
  });
});

// ─── redactForLogging ─────────────────────────────────────────────────────────

describe("redactForLogging()", () => {
  it("replaces email address with [REDACTED]", () => {
    const result = redactForLogging("Contact me at test@example.com please");
    expect(result).toContain("[REDACTED]");
    expect(result).not.toContain("test@example.com");
  });

  it("replaces credit card number with [REDACTED]", () => {
    const result = redactForLogging("Card: 4111 1111 1111 1111");
    expect(result).toContain("[REDACTED]");
    expect(result).not.toContain("4111");
  });

  it("replaces password pattern with [REDACTED]", () => {
    const result = redactForLogging("password=mypassword123");
    expect(result).toContain("[REDACTED]");
    expect(result).not.toContain("mypassword123");
  });

  it("does not modify safe text", () => {
    const safe = "I enjoy hiking in the mountains";
    expect(redactForLogging(safe)).toBe(safe);
  });

  it("returns a new string (original is unchanged)", () => {
    const original = "email: user@test.com";
    const result = redactForLogging(original);
    expect(result).not.toBe(original);
    expect(original).toContain("user@test.com");
  });

  it("handles empty string without error", () => {
    expect(redactForLogging("")).toBe("");
  });

  it("replaces multiple sensitive patterns in one string", () => {
    const text = "email: a@b.com and card 4111 1111 1111 1111";
    const result = redactForLogging(text);
    expect(result).not.toContain("a@b.com");
    expect(result).not.toContain("4111 1111 1111 1111");
  });
});

// ─── truncateForLog ───────────────────────────────────────────────────────────

describe("truncateForLog()", () => {
  it("returns string unchanged when under maxLength", () => {
    const short = "Hello!";
    expect(truncateForLog(short, 100)).toBe(short);
  });

  it("returns string unchanged when exactly at maxLength", () => {
    const exact = "a".repeat(100);
    expect(truncateForLog(exact, 100)).toBe(exact);
  });

  it("appends '...' when truncating", () => {
    const long = "a".repeat(200);
    const result = truncateForLog(long, 100);
    expect(result.endsWith("...")).toBe(true);
  });

  it("truncates to maxLength + 3 characters total ('...')", () => {
    const long = "a".repeat(200);
    const result = truncateForLog(long, 100);
    expect(result.length).toBe(103);
  });

  it("uses default maxLength of 100", () => {
    const long = "x".repeat(150);
    const result = truncateForLog(long);
    expect(result.length).toBe(103);
    expect(result.endsWith("...")).toBe(true);
  });

  it("handles empty string", () => {
    expect(truncateForLog("", 10)).toBe("");
  });
});
