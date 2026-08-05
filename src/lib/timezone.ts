import type { TimestampField } from "./types.js";

const VALID_TIMEZONE_PATTERN = /^[A-Za-z_]+\/[A-Za-z_\/]+$/;
const UTC = "UTC";

export function isValidTimezone(tz: string): boolean {
  if (tz === UTC) return true;
  if (!VALID_TIMEZONE_PATTERN.test(tz)) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function validateTimezone(tz: string | undefined): string {
  const zone = tz ?? UTC;
  if (!isValidTimezone(zone)) {
    throw new Error(
      `Invalid timezone: "${zone}". Use IANA timezone identifiers (e.g., "America/New_York", "UTC").`
    );
  }
  return zone;
}

export function toTimestampField(
  date: Date | string | null | undefined,
  timezone: string
): TimestampField {
  if (!date) {
    return { utc: "", local: "", timezone };
  }
  const d = typeof date === "string" ? new Date(date) : date;
  const utc = d.toISOString();
  const local = d.toLocaleString("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return { utc, local, timezone };
}

export function parseDateInTimezone(
  dateStr: string,
  timezone: string
): Date {
  const parts = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) {
    const asDate = new Date(dateStr);
    if (isNaN(asDate.getTime())) {
      throw new Error(
        `Invalid date: "${dateStr}". Use YYYY-MM-DD or ISO 8601 format.`
      );
    }
    return asDate;
  }

  const [, year, month, day] = parts;
  const localDateStr = `${year}-${month}-${day}T00:00:00`;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const utcGuess = new Date(`${localDateStr}Z`);
  const formatted = formatter.format(utcGuess);
  const utcParts = formatted.match(
    /(\d{2})\/(\d{2})\/(\d{4}),?\s*(\d{2}):(\d{2}):(\d{2})/
  );
  if (!utcParts) return utcGuess;

  const [, fMonth, fDay, fYear, fHour, fMin, fSec] = utcParts;
  const localResult = new Date(
    `${fYear}-${fMonth}-${fDay}T${fHour}:${fMin}:${fSec}Z`
  );

  const offsetMs = localResult.getTime() - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}
