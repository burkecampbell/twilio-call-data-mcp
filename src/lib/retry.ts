import type { RetryInfo } from "./types.js";

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

function jitter(ms: number): number {
  return ms * (0.5 + Math.random() * 0.5);
}

function isRetryable(error: unknown): boolean {
  if (error && typeof error === "object") {
    const e = error as { status?: number; code?: number };
    if (e.status === 429) return true;
    if (e.status && e.status >= 500) return true;
    if (e.code === 429) return true;
  }
  return false;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions
): Promise<{ result: T; retryInfo: RetryInfo }> {
  const maxRetries = options?.maxRetries ?? MAX_RETRIES;
  const baseDelay = options?.baseDelayMs ?? BASE_DELAY_MS;
  const maxDelay = options?.maxDelayMs ?? MAX_DELAY_MS;

  let lastError: unknown;
  let retries = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await fn();
      return {
        result,
        retryInfo: { retries, throttled: retries > 0 },
      };
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries || !isRetryable(error)) {
        throw new RetryExhaustedError(
          `Request failed after ${retries} retries`,
          lastError,
          { retries, throttled: true }
        );
      }
      retries++;
      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      await sleep(jitter(delay));
    }
  }

  throw new RetryExhaustedError(
    `Request failed after ${retries} retries`,
    lastError,
    { retries, throttled: true }
  );
}

export class RetryExhaustedError extends Error {
  public retryInfo: RetryInfo;
  public cause: unknown;

  constructor(message: string, cause: unknown, retryInfo: RetryInfo) {
    super(message);
    this.name = "RetryExhaustedError";
    this.cause = cause;
    this.retryInfo = retryInfo;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export { isRetryable };
