import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { makeDurationField } from "../lib/twilio-client.js";
import { validateTimezone, toTimestampField } from "../lib/timezone.js";
import type { CallDetail, ChildLeg } from "../lib/types.js";

export const getCallSchema = z.object({
  call_sid: z
    .string()
    .startsWith("CA")
    .describe("The Twilio Call SID (starts with 'CA')."),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone (e.g., 'America/Chicago'). Defaults to UTC."),
});

export type GetCallInput = z.infer<typeof getCallSchema>;

export async function getCall(
  client: TwilioClient,
  input: GetCallInput
): Promise<CallDetail> {
  const tz = validateTimezone(input.timezone);

  const { call, retryInfo } = await client.fetchCall(input.call_sid);
  const { calls: children, retryInfo: childRetryInfo } =
    await client.listChildCalls(input.call_sid);

  const childLegs: ChildLeg[] = children.map((child) => ({
    sid: child.sid,
    direction: child.direction,
    from: child.from,
    to: child.to,
    status: child.status,
    duration_seconds: makeDurationField(
      child.duration,
      "cdr",
      "ring_to_hangup"
    ),
    start_time: toTimestampField(child.startTime, tz),
  }));

  const totalRetries = retryInfo.retries + childRetryInfo.retries;

  return {
    sid: call.sid,
    direction: call.direction,
    from: call.from,
    to: call.to,
    status: call.status,
    start_time: toTimestampField(call.startTime, tz),
    end_time: call.endTime ? toTimestampField(call.endTime, tz) : null,
    duration_seconds: makeDurationField(
      call.duration,
      "cdr",
      "ring_to_hangup"
    ),
    talk_seconds: null,
    queue_name: null,
    agent_name: null,
    parent_call_sid: call.parentCallSid ?? null,
    child_legs: childLegs,
    forwarded_from: call.forwardedFrom ?? null,
    caller_name: call.callerName ?? null,
    price: call.price ?? null,
    price_unit: call.priceUnit ?? null,
    retry_info: {
      retries: totalRetries,
      throttled: totalRetries > 0,
    },
  };
}
