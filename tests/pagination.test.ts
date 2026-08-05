import { describe, it, expect } from "vitest";
import {
  buildPaginatedResponse,
  encodeCursor,
  decodeCursor,
} from "../src/lib/pagination.js";

describe("Pagination — admits truncation", () => {
  const makeItems = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      sid: `CA${String(i).padStart(32, "0")}`,
      start_time: { utc: `2026-03-08T${String(i).padStart(2, "0")}:00:00.000Z`, local: "", timezone: "UTC" },
      value: i,
    }));

  it("returns all items when under page size", () => {
    const items = makeItems(10);
    const result = buildPaginatedResponse(items, 50, null, null);

    expect(result.data).toHaveLength(10);
    expect(result.has_more).toBe(false);
    expect(result.truncated).toBe(false);
    expect(result.cursor).toBeNull();
    expect(result.page_size).toBe(50);
  });

  it("truncates and signals when items exceed page size", () => {
    const items = makeItems(51);
    const result = buildPaginatedResponse(items, 50, null, null);

    expect(result.data).toHaveLength(50);
    expect(result.has_more).toBe(true);
    expect(result.truncated).toBe(true);
    expect(result.cursor).not.toBeNull();
    expect(result.page_size).toBe(50);
  });

  it("empty result set returns empty array, not error", () => {
    const result = buildPaginatedResponse([], 50, null, null);

    expect(result.data).toEqual([]);
    expect(result.has_more).toBe(false);
    expect(result.truncated).toBe(false);
    expect(result.cursor).toBeNull();
  });

  it("exactly at page size is not truncated", () => {
    const items = makeItems(50);
    const result = buildPaginatedResponse(items, 50, null, null);

    expect(result.data).toHaveLength(50);
    expect(result.has_more).toBe(false);
    expect(result.truncated).toBe(false);
  });

  it("cursor round-trips correctly", () => {
    const item = {
      sid: "CA0000000000000000000000000000001",
      start_time: { utc: "2026-03-08T14:30:00.000Z", local: "", timezone: "UTC" },
    };

    const cursor = encodeCursor(item);
    expect(typeof cursor).toBe("string");
    expect(cursor.length).toBeGreaterThan(0);

    const decoded = decodeCursor(cursor);
    expect(decoded.sid).toBe("CA0000000000000000000000000000001");
    expect(decoded.ts).toBe("2026-03-08T14:30:00.000Z");
  });

  it("decodeCursor throws on garbage input", () => {
    expect(() => decodeCursor("not-a-valid-cursor!!!")).toThrow(
      "Invalid cursor"
    );
  });

  it("distinguishes 'there were N' from 'we stopped at N'", () => {
    // If we get exactly page_size items from the API, truncated is false
    const exactFit = buildPaginatedResponse(makeItems(50), 50, null, 50);
    expect(exactFit.truncated).toBe(false);
    expect(exactFit.total_available).toBe(50);

    // If we get more than page_size, truncated is true
    const overflow = buildPaginatedResponse(makeItems(51), 50, null, 100);
    expect(overflow.truncated).toBe(true);
    expect(overflow.total_available).toBe(100);
  });
});
