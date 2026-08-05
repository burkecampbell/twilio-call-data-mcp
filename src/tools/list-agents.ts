import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { validateTimezone, toTimestampField } from "../lib/timezone.js";
import type { AgentInfo } from "../lib/types.js";

export const listAgentsSchema = z.object({
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone. Defaults to UTC."),
});

export type ListAgentsInput = z.infer<typeof listAgentsSchema>;

export async function listAgents(
  client: TwilioClient,
  input: ListAgentsInput
): Promise<AgentInfo[]> {
  const tz = validateTimezone(input.timezone);
  const { workers, retryInfo } = await client.listWorkers();

  return workers.map((worker) => {
    let attributes: Record<string, unknown> = {};
    try {
      attributes =
        typeof worker.attributes === "string"
          ? JSON.parse(worker.attributes)
          : (worker.attributes as Record<string, unknown>) ?? {};
    } catch {
      // Malformed attributes
    }

    return {
      sid: worker.sid,
      friendly_name: worker.friendlyName,
      activity_name: worker.activityName,
      activity_sid: worker.activitySid,
      available: worker.available,
      attributes,
      date_updated: toTimestampField(worker.dateUpdated, tz),
      retry_info: retryInfo,
    };
  });
}
