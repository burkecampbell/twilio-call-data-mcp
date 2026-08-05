import Twilio from "twilio";
import type { TwilioConfig, DurationField, TimestampField } from "./types.js";
import { toTimestampField } from "./timezone.js";
import { withRetry } from "./retry.js";

export class TwilioClient {
  private client: ReturnType<typeof Twilio>;
  private workspaceSid: string | undefined;

  constructor(config: TwilioConfig) {
    this.client = Twilio(config.accountSid, config.authToken);
    this.workspaceSid = config.workspaceSid;
  }

  async listCalls(params: {
    startTimeAfter?: Date;
    startTimeBefore?: Date;
    from?: string;
    to?: string;
    status?: string;
    limit?: number;
    pageToken?: string;
  }) {
    const opts: Record<string, unknown> = {};
    if (params.startTimeAfter)
      opts.startTimeAfter = params.startTimeAfter;
    if (params.startTimeBefore)
      opts.startTimeBefore = params.startTimeBefore;
    if (params.from) opts.from = params.from;
    if (params.to) opts.to = params.to;
    if (params.status) opts.status = params.status;
    opts.pageSize = params.limit ?? 51;

    const { result, retryInfo } = await withRetry(() =>
      this.client.calls.list(opts as Parameters<typeof this.client.calls.list>[0])
    );

    return { calls: result, retryInfo };
  }

  async fetchCall(callSid: string) {
    const { result, retryInfo } = await withRetry(() =>
      this.client.calls(callSid).fetch()
    );
    return { call: result, retryInfo };
  }

  async listChildCalls(parentCallSid: string) {
    const { result, retryInfo } = await withRetry(() =>
      this.client.calls.list({ parentCallSid })
    );
    return { calls: result, retryInfo };
  }

  async listRecordings(callSid: string) {
    const { result, retryInfo } = await withRetry(() =>
      this.client.calls(callSid).recordings.list()
    );
    return { recordings: result, retryInfo };
  }

  async fetchRecording(recordingSid: string) {
    const { result, retryInfo } = await withRetry(() =>
      this.client.recordings(recordingSid).fetch()
    );
    return { recording: result, retryInfo };
  }

  async listTranscriptions(recordingSid: string) {
    const { result, retryInfo } = await withRetry(() =>
      this.client.recordings(recordingSid).transcriptions.list()
    );
    return { transcriptions: result, retryInfo };
  }

  async listWorkers() {
    this.requireWorkspace();
    const { result, retryInfo } = await withRetry(() =>
      this.client.taskrouter.v1
        .workspaces(this.workspaceSid!)
        .workers.list()
    );
    return { workers: result, retryInfo };
  }

  async fetchWorker(workerSid: string) {
    this.requireWorkspace();
    const { result, retryInfo } = await withRetry(() =>
      this.client.taskrouter.v1
        .workspaces(this.workspaceSid!)
        .workers(workerSid)
        .fetch()
    );
    return { worker: result, retryInfo };
  }

  async listWorkerReservations(workerSid: string) {
    this.requireWorkspace();
    const { result, retryInfo } = await withRetry(() =>
      this.client.taskrouter.v1
        .workspaces(this.workspaceSid!)
        .workers(workerSid)
        .reservations.list()
    );
    return { reservations: result, retryInfo };
  }

  async listEvents(params: {
    actorSid?: string;
    startDate?: Date;
    endDate?: Date;
  }) {
    this.requireWorkspace();
    const opts: {
      actorSid?: string;
      startDate?: Date;
      endDate?: Date;
    } = {};
    if (params.actorSid) opts.actorSid = params.actorSid;
    if (params.startDate) opts.startDate = params.startDate;
    if (params.endDate) opts.endDate = params.endDate;

    const { result, retryInfo } = await withRetry(() =>
      this.client.taskrouter.v1
        .workspaces(this.workspaceSid!)
        .events.list(opts)
    );
    return { events: result, retryInfo };
  }

  private requireWorkspace(): void {
    if (!this.workspaceSid) {
      throw new Error(
        "TWILIO_WORKSPACE_SID is required for TaskRouter operations. " +
          "Set it in your environment variables."
      );
    }
  }
}

export function makeDurationField(
  value: number | string | null | undefined,
  source: "cdr" | "taskrouter",
  measures: "ring_to_hangup" | "agent_audio_open"
): DurationField {
  const numValue =
    value === null || value === undefined
      ? 0
      : typeof value === "string"
        ? parseInt(value, 10) || 0
        : value;
  return { value: numValue, source, measures };
}
