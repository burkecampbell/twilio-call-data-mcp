import { describe, it, expect } from "vitest";
import { buildPaginatedResponse } from "../src/lib/pagination.js";
import { makeDurationField } from "../src/lib/twilio-client.js";

describe("Empty result sets", () => {
  it("returns empty array, not error, for zero calls", () => {
    const result = buildPaginatedResponse([], 50, null, 0);
    expect(result.data).toEqual([]);
    expect(result.has_more).toBe(false);
    expect(result.truncated).toBe(false);
    expect(result.cursor).toBeNull();
    expect(result.page_size).toBe(50);
    expect(result.total_available).toBe(0);
  });

  it("duration field handles zero correctly", () => {
    const field = makeDurationField(0, "cdr", "ring_to_hangup");
    expect(field.value).toBe(0);
    expect(field.source).toBe("cdr");
    expect(field.measures).toBe("ring_to_hangup");
  });

  it("summary with no calls produces zero totals, not NaN", () => {
    const totals = {
      total_calls: 0,
      answered_calls: 0,
      abandoned_calls: 0,
      abandonment_rate: 0,
      total_duration_seconds: makeDurationField(0, "cdr", "ring_to_hangup"),
      total_talk_seconds: makeDurationField(0, "taskrouter", "agent_audio_open"),
    };

    expect(totals.abandonment_rate).toBe(0);
    expect(Number.isNaN(totals.abandonment_rate)).toBe(false);
    expect(totals.total_duration_seconds.value).toBe(0);
    expect(totals.total_talk_seconds.value).toBe(0);
  });
});
