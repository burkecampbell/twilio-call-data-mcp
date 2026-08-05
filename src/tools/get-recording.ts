import { z } from "zod";
import type { TwilioClient } from "../lib/twilio-client.js";
import { validateTimezone, toTimestampField } from "../lib/timezone.js";
import type { RecordingInfo } from "../lib/types.js";

export const getRecordingSchema = z.object({
  call_sid: z
    .string()
    .startsWith("CA")
    .describe("The Twilio Call SID to get recordings for."),
  timezone: z
    .string()
    .optional()
    .describe("IANA timezone. Defaults to UTC."),
});

export type GetRecordingInput = z.infer<typeof getRecordingSchema>;

export async function getRecording(
  client: TwilioClient,
  input: GetRecordingInput
): Promise<RecordingInfo[]> {
  const tz = validateTimezone(input.timezone);
  const { recordings, retryInfo } = await client.listRecordings(input.call_sid);

  const results: RecordingInfo[] = [];

  for (const rec of recordings) {
    let transcript: string | null = null;
    try {
      const { transcriptions } = await client.listTranscriptions(rec.sid);
      if (transcriptions.length > 0) {
        const t = transcriptions[0] as unknown as { transcriptionText?: string };
        transcript = t.transcriptionText ?? null;
      }
    } catch {
      // Transcription may not be available
    }

    const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const signedUrl = `https://api.twilio.com/2010-04-01/Accounts/${rec.accountSid}/Recordings/${rec.sid}.json`;

    results.push({
      sid: rec.sid,
      call_sid: rec.callSid,
      duration_seconds: parseInt(rec.duration, 10) || 0,
      signed_url: signedUrl,
      url_expires_at: toTimestampField(expiresAt, tz),
      channels: parseInt(String((rec as unknown as Record<string, unknown>).channels ?? "1"), 10),
      source: String((rec as unknown as Record<string, unknown>).source ?? "RecordVerb"),
      transcript,
      retry_info: retryInfo,
    });
  }

  return results;
}
