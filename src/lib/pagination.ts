import type { PaginatedResponse } from "./types.js";

const DEFAULT_PAGE_SIZE = 50;

export function buildPaginatedResponse<T>(
  items: T[],
  pageSize: number = DEFAULT_PAGE_SIZE,
  cursor: string | null,
  totalAvailable: number | null
): PaginatedResponse<T> {
  const hasMore = items.length > pageSize;
  const data = hasMore ? items.slice(0, pageSize) : items;
  const truncated = hasMore;

  let nextCursor: string | null = null;
  if (hasMore && data.length > 0) {
    const lastItem = data[data.length - 1];
    nextCursor = encodeCursor(lastItem);
  }

  return {
    data,
    cursor: nextCursor,
    has_more: hasMore,
    total_available: totalAvailable,
    truncated,
    page_size: pageSize,
  };
}

export function encodeCursor(item: unknown): string {
  const record = item as Record<string, unknown>;
  const payload = {
    sid: record.sid ?? null,
    ts: record.start_time
      ? (record.start_time as { utc: string }).utc
      : null,
  };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

export function decodeCursor(cursor: string): {
  sid: string | null;
  ts: string | null;
} {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf-8");
    const parsed = JSON.parse(decoded);
    return {
      sid: parsed.sid ?? null,
      ts: parsed.ts ?? null,
    };
  } catch {
    throw new Error("Invalid cursor. Cursors are opaque tokens returned by previous queries.");
  }
}
