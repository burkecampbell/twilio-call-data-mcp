import { describe, it, expect } from "vitest";
import { makeDurationField } from "../src/lib/twilio-client.js";
import type { DurationField } from "../src/lib/types.js";

describe("Duration fields — the 42 vs 35 rule", () => {
  it("labels CDR duration with source and measurement", () => {
    const field = makeDurationField(42, "cdr", "ring_to_hangup");
    expect(field).toEqual({
      value: 42,
      source: "cdr",
      measures: "ring_to_hangup",
    });
  });

  it("labels TaskRouter talk time with source and measurement", () => {
    const field = makeDurationField(35, "taskrouter", "agent_audio_open");
    expect(field).toEqual({
      value: 35,
      source: "taskrouter",
      measures: "agent_audio_open",
    });
  });

  it("never conflates CDR and TaskRouter values", () => {
    const cdr = makeDurationField(42, "cdr", "ring_to_hangup");
    const tr = makeDurationField(35, "taskrouter", "agent_audio_open");

    expect(cdr.source).not.toBe(tr.source);
    expect(cdr.measures).not.toBe(tr.measures);
    expect(cdr.value).not.toBe(tr.value);
  });

  it("handles string input by parsing to integer", () => {
    const field = makeDurationField("42", "cdr", "ring_to_hangup");
    expect(field.value).toBe(42);
  });

  it("handles null input as zero", () => {
    const field = makeDurationField(null, "cdr", "ring_to_hangup");
    expect(field.value).toBe(0);
  });

  it("handles undefined input as zero", () => {
    const field = makeDurationField(undefined, "taskrouter", "agent_audio_open");
    expect(field.value).toBe(0);
  });

  it("both fields present in a simulated call record", () => {
    const callRecord = {
      duration_seconds: makeDurationField(42, "cdr", "ring_to_hangup"),
      talk_seconds: makeDurationField(35, "taskrouter", "agent_audio_open"),
    };

    expect(callRecord.duration_seconds.value).toBe(42);
    expect(callRecord.duration_seconds.source).toBe("cdr");
    expect(callRecord.duration_seconds.measures).toBe("ring_to_hangup");

    expect(callRecord.talk_seconds.value).toBe(35);
    expect(callRecord.talk_seconds.source).toBe("taskrouter");
    expect(callRecord.talk_seconds.measures).toBe("agent_audio_open");
  });
});
