import { describe, it, expect } from "vitest";
import { advanceScheduleDate } from "./recurring";

describe("advanceScheduleDate", () => {
  it("advances a week for WEEKLY", () => {
    const next = advanceScheduleDate(new Date("2026-01-01T00:00:00.000Z"), "WEEKLY");
    expect(next.toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });

  it("advances two weeks for BIWEEKLY", () => {
    const next = advanceScheduleDate(new Date("2026-01-01T00:00:00.000Z"), "BIWEEKLY");
    expect(next.toISOString()).toBe("2026-01-15T00:00:00.000Z");
  });

  it("advances a month for MONTHLY", () => {
    const next = advanceScheduleDate(new Date("2026-01-15T00:00:00.000Z"), "MONTHLY");
    expect(next.toISOString()).toBe("2026-02-15T00:00:00.000Z");
  });

  it("handles a MONTHLY advance across a year boundary", () => {
    const next = advanceScheduleDate(new Date("2026-12-15T00:00:00.000Z"), "MONTHLY");
    expect(next.toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });

  it("does not mutate the input date", () => {
    const original = new Date("2026-01-01T00:00:00.000Z");
    const originalTime = original.getTime();
    advanceScheduleDate(original, "MONTHLY");
    expect(original.getTime()).toBe(originalTime);
  });
});
