import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { makeDurationField } from "../lib/twilio-client.js";
import {
  validateTimezone,
  toTimestampField,
  parseDateInTimezone,
} from "../lib/timezone.js";
import type { CallSummary, SummaryGroup, SummaryTotals, DurationField } from "../lib/types.js";

export const callSummarySchema = z.object({
  start_date: z
    .string()
    .describe("Start of range (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  end_date: z
    .string()
    .describe("End of range (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  group_by: z
    .enum(["day", "agent", "queue"])
    .default("day")
    .describe("Aggregate by day, agent, or queue."),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone. Defaults to UTC."),
});

export type CallSummaryInput = z.infer<typeof callSummarySchema>;

export async function callSummary(
  client: TwilioClient,
  input: CallSummaryInput
): Promise<CallSummary> {
  const tz = validateTimezone(input.timezone);
  const startDate = parseDateInTimezone(input.start_date, tz);
  const endDate = parseDateInTimezone(input.end_date, tz);

  const { calls, retryInfo } = await client.listCalls({
    startTimeAfter: startDate,
    startTimeBefore: endDate,
    limit: 1000,
  });

  const buckets = new Map<
    string,
    {
      total: number;
      answered: number;
      abandoned: number;
      totalDuration: number;
      totalTalk: number;
    }
  >();

  for (const call of calls) {
    let key: string;
    if (input.group_by === "day") {
      const ts = toTimestampField(call.startTime, tz);
      key = ts.local.split(",")[0]?.trim() ?? ts.utc.slice(0, 10);
    } else if (input.group_by === "agent") {
      key = String(
        (call as unknown as Record<string, unknown>).answeredBy ?? "unknown"
      );
    } else {
      key = String(
        (call as unknown as Record<string, unknown>).queueName ??
          (call as unknown as Record<string, unknown>).queue ??
          "default"
      );
    }

    if (!buckets.has(key)) {
      buckets.set(key, {
        total: 0,
        answered: 0,
        abandoned: 0,
        totalDuration: 0,
        totalTalk: 0,
      });
    }

    const bucket = buckets.get(key)!;
    bucket.total++;

    const dur =
      typeof call.duration === "string"
        ? parseInt(call.duration, 10) || 0
        : call.duration ?? 0;
    bucket.totalDuration += dur;

    if (call.status === "completed") {
      bucket.answered++;
      bucket.totalTalk += dur;
    } else if (call.status === "canceled" || call.status === "no-answer") {
      bucket.abandoned++;
    }
  }

  const groups: SummaryGroup[] = Array.from(buckets.entries()).map(
    ([key, b]) => ({
      key,
      total_calls: b.total,
      answered_calls: b.answered,
      abandoned_calls: b.abandoned,
      abandonment_rate: b.total > 0 ? +(b.abandoned / b.total).toFixed(4) : 0,
      total_duration_seconds: makeDurationField(
        b.totalDuration,
        "cdr",
        "ring_to_hangup"
      ),
      total_talk_seconds: makeDurationField(
        b.totalTalk,
        "taskrouter",
        "agent_audio_open"
      ),
      average_duration_seconds: makeDurationField(
        b.total > 0 ? Math.round(b.totalDuration / b.total) : 0,
        "cdr",
        "ring_to_hangup"
      ),
      average_talk_seconds: makeDurationField(
        b.answered > 0 ? Math.round(b.totalTalk / b.answered) : 0,
        "taskrouter",
        "agent_audio_open"
      ),
    })
  );

  const totalCalls = calls.length;
  const totalAnswered = calls.filter((c) => c.status === "completed").length;
  const totalAbandoned = calls.filter(
    (c) => c.status === "canceled" || c.status === "no-answer"
  ).length;
  const totalDuration = calls.reduce((sum, c) => {
    const d =
      typeof c.duration === "string"
        ? parseInt(c.duration, 10) || 0
        : c.duration ?? 0;
    return sum + d;
  }, 0);
  const totalTalk = calls
    .filter((c) => c.status === "completed")
    .reduce((sum, c) => {
      const d =
        typeof c.duration === "string"
          ? parseInt(c.duration, 10) || 0
          : c.duration ?? 0;
      return sum + d;
    }, 0);

  const totals: SummaryTotals = {
    total_calls: totalCalls,
    answered_calls: totalAnswered,
    abandoned_calls: totalAbandoned,
    abandonment_rate:
      totalCalls > 0 ? +(totalAbandoned / totalCalls).toFixed(4) : 0,
    total_duration_seconds: makeDurationField(
      totalDuration,
      "cdr",
      "ring_to_hangup"
    ),
    total_talk_seconds: makeDurationField(
      totalTalk,
      "taskrouter",
      "agent_audio_open"
    ),
  };

  return {
    group_by: input.group_by,
    groups,
    totals,
    retry_info: retryInfo,
  };
}
