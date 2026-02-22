/**
 * Tests for src/utils/retry.ts
 * Red-Green-Refactor: London School TDD
 * Uses real timers with tiny delays for fast, deterministic tests.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { withRetry } from "../../src/utils/retry.js";

// ─── withRetry ────────────────────────────────────────────────────────────────

describe("withRetry()", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns result immediately when operation succeeds on first attempt", async () => {
    const operation = vi.fn().mockResolvedValue("success");

    const resultPromise = withRetry(operation, {
      maxAttempts: 3,
      initialDelayMs: 100,
      backoffMultiplier: 2,
    });
    // No timers needed — succeeds on first attempt
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe("success");
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries after failure and succeeds on second attempt", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error("transient error"))
      .mockResolvedValue("recovered");

    const resultPromise = withRetry(operation, {
      maxAttempts: 3,
      initialDelayMs: 100,
      backoffMultiplier: 2,
    });
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe("recovered");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("throws last error when all attempts exhausted", async () => {
    const finalError = new Error("permanent failure");
    const operation = vi.fn().mockRejectedValue(finalError);

    const resultPromise = withRetry(operation, {
      maxAttempts: 3,
      initialDelayMs: 100,
      backoffMultiplier: 2,
    });

    // Attach rejects handler before running timers to avoid unhandled rejections
    await Promise.all([
      expect(resultPromise).rejects.toThrow("permanent failure"),
      vi.runAllTimersAsync(),
    ]);
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("stops retrying immediately when shouldRetry returns false", async () => {
    const operation = vi.fn().mockRejectedValue(new Error("non-retryable"));

    const resultPromise = withRetry(operation, {
      maxAttempts: 5,
      initialDelayMs: 100,
      backoffMultiplier: 2,
      shouldRetry: () => false,
    });

    await Promise.all([
      expect(resultPromise).rejects.toThrow("non-retryable"),
      vi.runAllTimersAsync(),
    ]);
    // Should stop after first failure — shouldRetry returned false
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("applies exponential backoff between retries", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error("fail 1"))
      .mockRejectedValueOnce(new Error("fail 2"))
      .mockResolvedValue("ok");

    // Spy on setTimeout to capture delay values
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

    const resultPromise = withRetry(operation, {
      maxAttempts: 3,
      initialDelayMs: 500,
      backoffMultiplier: 2,
    });
    await vi.runAllTimersAsync();
    await resultPromise;

    // Extract ms delays from setTimeout calls (filter out non-retry calls)
    const retryCalls = setTimeoutSpy.mock.calls.filter(
      (call) => typeof call[1] === "number" && (call[1] as number) > 0
    );

    // First retry: 500ms, second retry: 1000ms
    expect(retryCalls[0]?.[1]).toBe(500);
    expect(retryCalls[1]?.[1]).toBe(1000);
  });

  it("uses maxAttempts=1 — does not retry at all", async () => {
    const operation = vi.fn().mockRejectedValue(new Error("only once"));

    const resultPromise = withRetry(operation, {
      maxAttempts: 1,
      initialDelayMs: 100,
      backoffMultiplier: 2,
    });

    await Promise.all([
      expect(resultPromise).rejects.toThrow("only once"),
      vi.runAllTimersAsync(),
    ]);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("passes operationName in options without breaking behavior", async () => {
    const operation = vi.fn().mockResolvedValue(42);

    const resultPromise = withRetry(operation, {
      maxAttempts: 2,
      initialDelayMs: 100,
      backoffMultiplier: 2,
      operationName: "test-op",
    });
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(42);
  });

  it("wraps non-Error thrown values into Error", async () => {
    const operation = vi.fn().mockImplementation(async () => {
      throw "raw string error";
    });

    const resultPromise = withRetry(operation, {
      maxAttempts: 1,
      initialDelayMs: 100,
      backoffMultiplier: 2,
    });

    await Promise.all([
      expect(resultPromise).rejects.toBeInstanceOf(Error),
      vi.runAllTimersAsync(),
    ]);
  });

  it("calls shouldRetry with the error object", async () => {
    const err = new Error("test-error");
    const operation = vi.fn().mockRejectedValue(err);
    const shouldRetry = vi.fn().mockReturnValue(false);

    const resultPromise = withRetry(operation, {
      maxAttempts: 3,
      initialDelayMs: 100,
      backoffMultiplier: 2,
      shouldRetry,
    });

    await Promise.all([
      expect(resultPromise).rejects.toThrow(),
      vi.runAllTimersAsync(),
    ]);
    expect(shouldRetry).toHaveBeenCalledWith(err);
  });
});
