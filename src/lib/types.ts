export interface DurationField {
  value: number;
  source: "cdr" | "taskrouter";
  measures: "ring_to_hangup" | "agent_audio_open";
}

export interface TimestampField {
  utc: string;
  local: string;
  timezone: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  cursor: string | null;
  has_more: boolean;
  total_available: number | null;
  truncated: boolean;
  page_size: number;
}

export interface RetryInfo {
  retries: number;
  throttled: boolean;
}

export interface CallRecord {
  sid: string;
  direction: string;
  from: string;
  to: string;
  status: string;
  start_time: TimestampField;
  end_time: TimestampField | null;
  duration_seconds: DurationField;
  talk_seconds: DurationField | null;
  queue_name: string | null;
  agent_name: string | null;
  retry_info: RetryInfo;
}

export interface CallDetail extends CallRecord {
  parent_call_sid: string | null;
  child_legs: ChildLeg[];
  forwarded_from: string | null;
  caller_name: string | null;
  price: string | null;
  price_unit: string | null;
}

export interface ChildLeg {
  sid: string;
  direction: string;
  from: string;
  to: string;
  status: string;
  duration_seconds: DurationField;
  start_time: TimestampField;
}

export interface RecordingInfo {
  sid: string;
  call_sid: string;
  duration_seconds: number;
  signed_url: string;
  url_expires_at: TimestampField;
  channels: number;
  source: string;
  transcript: string | null;
  retry_info: RetryInfo;
}

export interface AgentInfo {
  sid: string;
  friendly_name: string;
  activity_name: string;
  activity_sid: string;
  available: boolean;
  attributes: Record<string, unknown>;
  date_updated: TimestampField;
  retry_info: RetryInfo;
}

export interface AgentActivity {
  worker_sid: string;
  worker_name: string;
  events: ActivityEvent[];
  reservations: ReservationRecord[];
  summary: {
    total_calls_handled: number;
    total_talk_seconds: DurationField;
    average_talk_seconds: DurationField;
    total_hold_seconds: number;
    total_wrap_seconds: number;
  };
  retry_info: RetryInfo;
}

export interface ActivityEvent {
  event_type: string;
  timestamp: TimestampField;
  activity_name: string;
  activity_sid: string;
}

export interface ReservationRecord {
  sid: string;
  task_sid: string;
  status: string;
  created: TimestampField;
  updated: TimestampField;
  age_in_queue: number;
  talk_seconds: DurationField;
}

export interface CallSummary {
  group_by: "day" | "agent" | "queue";
  groups: SummaryGroup[];
  totals: SummaryTotals;
  retry_info: RetryInfo;
}

export interface SummaryGroup {
  key: string;
  total_calls: number;
  answered_calls: number;
  abandoned_calls: number;
  abandonment_rate: number;
  total_duration_seconds: DurationField;
  total_talk_seconds: DurationField;
  average_duration_seconds: DurationField;
  average_talk_seconds: DurationField;
}

export interface SummaryTotals {
  total_calls: number;
  answered_calls: number;
  abandoned_calls: number;
  abandonment_rate: number;
  total_duration_seconds: DurationField;
  total_talk_seconds: DurationField;
}

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  workspaceSid?: string;
}
