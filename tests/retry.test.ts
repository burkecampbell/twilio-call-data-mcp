import { describe, it, expect, vi } from "vitest";
import { withRetry, RetryExhaustedError, isRetryable } from "../src/lib/retry.js";

describe("Rate limit handling — exponential backoff with jitter", () => {
  it("returns result and zero retries on success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const { result, retryInfo } = await withRetry(fn, {
      maxRetries: 3,
      baseDelayMs: 10,
    });

    expect(result).toBe("ok");
    expect(retryInfo.retries).toBe(0);
    expect(retryInfo.throttled).toBe(false);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on 429 and succeeds", async () => {
    const error429 = { status: 429, message: "Too Many Requests" };
    const fn = vi
      .fn()
      .mockRejectedValueOnce(error429)
      .mockRejectedValueOnce(error429)
      .mockResolvedValue("recovered");

    const { result, retryInfo } = await withRetry(fn, {
      maxRetries: 5,
      baseDelayMs: 1,
      maxDelayMs: 10,
    });

    expect(result).toBe("recovered");
    expect(retryInfo.retries).toBe(2);
    expect(retryInfo.throttled).toBe(true);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("retries on 5xx and succeeds", async () => {
    const error500 = { status: 500, message: "Internal Server Error" };
    const fn = vi
      .fn()
      .mockRejectedValueOnce(error500)
      .mockResolvedValue("recovered");

    const { result, retryInfo } = await withRetry(fn, {
      maxRetries: 3,
      baseDelayMs: 1,
    });

    expect(result).toBe("recovered");
    expect(retryInfo.retries).toBe(1);
    expect(retryInfo.throttled).toBe(true);
  });

  it("gives up after max retries and includes retry count", async () => {
    const error429 = { status: 429, message: "Too Many Requests" };
    const fn = vi.fn().mockRejectedValue(error429);

    await expect(
      withRetry(fn, { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 5 })
    ).rejects.toThrow(RetryExhaustedError);

    try {
      await withRetry(fn, { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 5 });
    } catch (e) {
      const err = e as RetryExhaustedError;
      expect(err.retryInfo.retries).toBe(3);
      expect(err.retryInfo.throttled).toBe(true);
    }
  });

  it("does not retry non-retryable errors", async () => {
    const error400 = { status: 400, message: "Bad Request" };
    const fn = vi.fn().mockRejectedValue(error400);

    await expect(
      withRetry(fn, { maxRetries: 5, baseDelayMs: 1 })
    ).rejects.toThrow();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  describe("isRetryable", () => {
    it("returns true for 429", () => {
      expect(isRetryable({ status: 429 })).toBe(true);
    });

    it("returns true for 500+", () => {
      expect(isRetryable({ status: 500 })).toBe(true);
      expect(isRetryable({ status: 502 })).toBe(true);
      expect(isRetryable({ status: 503 })).toBe(true);
    });

    it("returns false for 400-level errors (except 429)", () => {
      expect(isRetryable({ status: 400 })).toBe(false);
      expect(isRetryable({ status: 401 })).toBe(false);
      expect(isRetryable({ status: 404 })).toBe(false);
    });

    it("returns false for non-HTTP errors", () => {
      expect(isRetryable(new Error("network"))).toBe(false);
      expect(isRetryable(null)).toBe(false);
      expect(isRetryable(undefined)).toBe(false);
    });
  });
});
