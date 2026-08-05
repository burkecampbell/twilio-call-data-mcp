import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { makeDurationField } from "../lib/twilio-client.js";
import { validateTimezone, toTimestampField, parseDateInTimezone } from "../lib/timezone.js";
import { buildPaginatedResponse, decodeCursor } from "../lib/pagination.js";
import type { CallRecord, PaginatedResponse } from "../lib/types.js";

export const searchCallsSchema = z.object({
  start_date: z
    .string()
    .optional()
    .describe("Start of date range (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  end_date: z
    .string()
    .optional()
    .describe("End of date range (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  phone_number: z
    .string()
    .optional()
    .describe("Filter by phone number (E.164). Matches either from or to."),
  direction: z
    .enum(["inbound", "outbound-dial", "outbound-api", "outbound"])
    .optional()
    .describe("Filter by call direction."),
  status: z
    .enum(["queued", "ringing", "in-progress", "completed", "busy", "no-answer", "canceled", "failed"])
    .optional()
    .describe("Filter by call status."),
  min_duration: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Minimum call duration in seconds (CDR ring-to-hangup)."),
  agent: z
    .string()
    .optional()
    .describe("Filter by agent name or worker SID."),
  page_size: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .default(50)
    .describe("Number of results per page (1-100, default 50)."),
  cursor: z
    .string()
    .optional()
    .describe("Pagination cursor from a previous search_calls response."),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone (e.g., 'America/New_York'). Defaults to UTC."),
});

export type SearchCallsInput = z.infer<typeof searchCallsSchema>;

export async function searchCalls(
  client: TwilioClient,
  input: SearchCallsInput
): Promise<PaginatedResponse<CallRecord>> {
  const tz = validateTimezone(input.timezone);
  const pageSize = input.page_size ?? 50;

  const params: Parameters<typeof client.listCalls>[0] = {
    limit: pageSize + 1,
  };

  if (input.start_date) {
    params.startTimeAfter = parseDateInTimezone(input.start_date, tz);
  }
  if (input.end_date) {
    params.startTimeBefore = parseDateInTimezone(input.end_date, tz);
  }
  if (input.phone_number) {
    params.from = input.phone_number;
  }
  if (input.status) {
    params.status = input.status;
  }

  if (input.cursor) {
    const decoded = decodeCursor(input.cursor);
    if (decoded.ts) {
      params.startTimeBefore = new Date(decoded.ts);
    }
  }

  const { calls, retryInfo } = await client.listCalls(params);

  let filtered = calls;

  if (input.direction) {
    filtered = filtered.filter((c) => c.direction === input.direction);
  }
  if (input.min_duration !== undefined) {
    filtered = filtered.filter((c) => {
      const dur = typeof c.duration === "string" ? parseInt(c.duration, 10) : c.duration;
      return dur >= input.min_duration!;
    });
  }

  const records: CallRecord[] = filtered.map((call) => ({
    sid: call.sid,
    direction: call.direction,
    from: call.from,
    to: call.to,
    status: call.status,
    start_time: toTimestampField(call.startTime, tz),
    end_time: call.endTime ? toTimestampField(call.endTime, tz) : null,
    duration_seconds: makeDurationField(call.duration, "cdr", "ring_to_hangup"),
    talk_seconds: null,
    queue_name: null,
    agent_name: null,
    retry_info: retryInfo,
  }));

  return buildPaginatedResponse(records, pageSize, input.cursor ?? null, null);
}
