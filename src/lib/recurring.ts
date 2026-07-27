import { db } from "@/lib/db";
import { createPayrollRun } from "@/lib/payroll";

export type RecurringFrequency = "WEEKLY" | "BIWEEKLY" | "MONTHLY";

/** Pure date math so the "what's the next run date" logic is testable
 * without touching the database. */
export function advanceScheduleDate(from: Date, frequency: RecurringFrequency): Date {
  const next = new Date(from);
  switch (frequency) {
    case "WEEKLY":
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    case "BIWEEKLY":
      next.setUTCDate(next.getUTCDate() + 14);
      return next;
    case "MONTHLY":
      next.setUTCMonth(next.getUTCMonth() + 1);
      return next;
  }
}

/**
 * Finds every active recurring schedule whose nextRunDate has arrived,
 * creates a DRAFT payroll run for each (still requires human approval —
 * recurring schedules automate *generation*, not unattended settlement),
 * and advances each schedule to its next date.
 */
export async function runDueSchedules(now: Date = new Date()) {
  const dueSchedules = await db.recurringSchedule.findMany({
    where: { active: true, nextRunDate: { lte: now } },
  });

  const results = [];
  for (const schedule of dueSchedules) {
    const run = await createPayrollRun(schedule.companyId, schedule.nextRunDate);
    await db.recurringSchedule.update({
      where: { id: schedule.id },
      data: {
        lastRunAt: now,
        nextRunDate: advanceScheduleDate(schedule.nextRunDate, schedule.frequency as RecurringFrequency),
      },
    });
    results.push({ scheduleId: schedule.id, payrollRunId: run.id });
  }

  return results;
}
