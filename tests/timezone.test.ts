import { describe, it, expect } from "vitest";
import {
  isValidTimezone,
  validateTimezone,
  toTimestampField,
  parseDateInTimezone,
} from "../src/lib/timezone.js";

describe("Timezone handling", () => {
  describe("isValidTimezone", () => {
    it("accepts UTC", () => {
      expect(isValidTimezone("UTC")).toBe(true);
    });

    it("accepts IANA timezone identifiers", () => {
      expect(isValidTimezone("America/New_York")).toBe(true);
      expect(isValidTimezone("America/Chicago")).toBe(true);
      expect(isValidTimezone("Europe/London")).toBe(true);
      expect(isValidTimezone("Asia/Tokyo")).toBe(true);
    });

    it("rejects invalid timezone strings", () => {
      expect(isValidTimezone("EST")).toBe(false);
      expect(isValidTimezone("Eastern")).toBe(false);
      expect(isValidTimezone("GMT+5")).toBe(false);
      expect(isValidTimezone("")).toBe(false);
    });
  });

  describe("validateTimezone", () => {
    it("defaults to UTC when undefined", () => {
      expect(validateTimezone(undefined)).toBe("UTC");
    });

    it("passes through valid timezone", () => {
      expect(validateTimezone("America/New_York")).toBe("America/New_York");
    });

    it("throws on invalid timezone", () => {
      expect(() => validateTimezone("NotATimezone")).toThrow("Invalid timezone");
    });
  });

  describe("toTimestampField", () => {
    it("stamps UTC and local with the timezone", () => {
      const ts = toTimestampField("2026-03-08T14:30:00.000Z", "UTC");
      expect(ts.timezone).toBe("UTC");
      expect(ts.utc).toBe("2026-03-08T14:30:00.000Z");
      expect(ts.local).toContain("14:30:00");
    });

    it("converts to a different timezone", () => {
      // 2026-03-08 is after US spring-forward, so America/New_York is EDT (UTC-4)
      // 14:30 UTC = 10:30 EDT
      const ts = toTimestampField(
        "2026-03-08T14:30:00.000Z",
        "America/New_York"
      );
      expect(ts.timezone).toBe("America/New_York");
      expect(ts.utc).toBe("2026-03-08T14:30:00.000Z");
      expect(ts.local).toContain("10:30:00");
    });

    it("handles null input gracefully", () => {
      const ts = toTimestampField(null, "UTC");
      expect(ts.utc).toBe("");
      expect(ts.local).toBe("");
      expect(ts.timezone).toBe("UTC");
    });
  });

  describe("DST boundary conversion", () => {
    it("correctly handles the spring-forward boundary (US 2026: March 8)", () => {
      // 2026-03-08 02:00 AM EST -> 03:00 AM EDT (spring forward)
      // A call at 06:30 UTC = 01:30 AM EST (before spring forward)
      const beforeDst = toTimestampField(
        "2026-03-08T06:30:00.000Z",
        "America/New_York"
      );
      expect(beforeDst.timezone).toBe("America/New_York");

      // A call at 07:30 UTC = 03:30 AM EDT (after spring forward)
      const afterDst = toTimestampField(
        "2026-03-08T07:30:00.000Z",
        "America/New_York"
      );
      expect(afterDst.timezone).toBe("America/New_York");

      // The hour offset changes between these two calls
      // Before: UTC-5 (EST) → 06:30 UTC = 01:30 local
      // After: UTC-4 (EDT) → 07:30 UTC = 03:30 local
      // The local times should differ by 2 hours despite UTC differing by only 1 hour
      expect(beforeDst.local).toContain("01:30:00");
      expect(afterDst.local).toContain("03:30:00");
    });
  });

  describe("parseDateInTimezone", () => {
    it("parses YYYY-MM-DD relative to the given timezone", () => {
      const utcDate = parseDateInTimezone("2026-03-08", "UTC");
      expect(utcDate.toISOString()).toBe("2026-03-08T00:00:00.000Z");
    });

    it("parses ISO 8601 strings directly", () => {
      const date = parseDateInTimezone("2026-03-08T14:30:00Z", "UTC");
      expect(date.toISOString()).toBe("2026-03-08T14:30:00.000Z");
    });

    it("throws on invalid date strings", () => {
      expect(() => parseDateInTimezone("not-a-date", "UTC")).toThrow(
        "Invalid date"
      );
    });
  });
});
