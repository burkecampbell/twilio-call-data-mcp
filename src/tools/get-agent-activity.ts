import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { makeDurationField } from "../lib/twilio-client.js";
import {
  validateTimezone,
  toTimestampField,
  parseDateInTimezone,
} from "../lib/timezone.js";
import type {
  AgentActivity,
  ActivityEvent,
  ReservationRecord,
  DurationField,
} from "../lib/types.js";

export const getAgentActivitySchema = z.object({
  worker_sid: z
    .string()
    .startsWith("WK")
    .describe("The TaskRouter Worker SID (starts with 'WK')."),
  start_date: z
    .string()
    .describe("Start of window (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  end_date: z
    .string()
    .describe("End of window (YYYY-MM-DD or ISO 8601). Interpreted in the given timezone."),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone. Defaults to UTC."),
});

export type GetAgentActivityInput = z.infer<typeof getAgentActivitySchema>;

export async function getAgentActivity(
  client: TwilioClient,
  input: GetAgentActivityInput
): Promise<AgentActivity> {
  const tz = validateTimezone(input.timezone);
  const startDate = parseDateInTimezone(input.start_date, tz);
  const endDate = parseDateInTimezone(input.end_date, tz);

  const { worker, retryInfo: workerRetry } = await client.fetchWorker(
    input.worker_sid
  );
  const { events: rawEvents, retryInfo: eventRetry } = await client.listEvents({
    actorSid: input.worker_sid,
    startDate,
    endDate,
  });
  const { reservations: rawReservations, retryInfo: resRetry } =
    await client.listWorkerReservations(input.worker_sid);

  const events: ActivityEvent[] = rawEvents.map((evt) => ({
    event_type: evt.eventType,
    timestamp: toTimestampField(evt.eventDate, tz),
    activity_name: String(
      (evt as unknown as Record<string, unknown>).eventDescription ?? evt.eventType
    ),
    activity_sid: String(
      (evt as unknown as Record<string, unknown>).actorSid ?? ""
    ),
  }));

  const reservations: ReservationRecord[] = rawReservations.map((res) => {
    const created = res.dateCreated
      ? new Date(res.dateCreated as unknown as string)
      : new Date();
    const updated = res.dateUpdated
      ? new Date(res.dateUpdated as unknown as string)
      : new Date();
    const ageInQueue = (res as unknown as Record<string, unknown>).age ?? 0;
    const talkTime = Math.max(
      0,
      Math.round((updated.getTime() - created.getTime()) / 1000)
    );

    return {
      sid: res.sid,
      task_sid: res.taskSid,
      status: res.reservationStatus,
      created: toTimestampField(created, tz),
      updated: toTimestampField(updated, tz),
      age_in_queue: Number(ageInQueue),
      talk_seconds: makeDurationField(
        talkTime,
        "taskrouter",
        "agent_audio_open"
      ),
    };
  });

  const completedReservations = reservations.filter(
    (r) => r.status === "completed" || r.status === "accepted"
  );
  const totalTalk = completedReservations.reduce(
    (sum, r) => sum + r.talk_seconds.value,
    0
  );
  const avgTalk =
    completedReservations.length > 0
      ? Math.round(totalTalk / completedReservations.length)
      : 0;

  const totalRetries =
    workerRetry.retries + eventRetry.retries + resRetry.retries;

  return {
    worker_sid: worker.sid,
    worker_name: worker.friendlyName,
    events,
    reservations,
    summary: {
      total_calls_handled: completedReservations.length,
      total_talk_seconds: makeDurationField(
        totalTalk,
        "taskrouter",
        "agent_audio_open"
      ),
      average_talk_seconds: makeDurationField(
        avgTalk,
        "taskrouter",
        "agent_audio_open"
      ),
      total_hold_seconds: 0,
      total_wrap_seconds: 0,
    },
    retry_info: { retries: totalRetries, throttled: totalRetries > 0 },
  };
}
