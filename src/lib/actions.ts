"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { createPayrollRun, approvePayrollRun, settlePayrollRun } from "@/lib/payroll";
import { depositToTreasury } from "@/lib/treasury";
import { validateDistributionPreferences } from "@/lib/distribution";
import { createInvoice, sendInvoice, payInvoice } from "@/lib/invoices";
import { runDueSchedules } from "@/lib/recurring";

function dollarsToCents(dollars: string): number {
  const value = Math.round(Number(dollars) * 100);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid dollar amount: "${dollars}"`);
  }
  return value;
}

export async function createPayrollRunAction(companyId: string, formData: FormData) {
  const payDate = new Date(String(formData.get("payDate")));
  await createPayrollRun(companyId, payDate);
  revalidatePath("/admin");
}

export async function approvePayrollRunAction(payrollRunId: string) {
  await approvePayrollRun(payrollRunId);
  revalidatePath("/admin");
  revalidatePath(`/admin/payroll/${payrollRunId}`);
}

export async function settlePayrollRunAction(payrollRunId: string) {
  await settlePayrollRun(payrollRunId);
  revalidatePath("/admin");
  revalidatePath(`/admin/payroll/${payrollRunId}`);
}

export async function depositTreasuryAction(companyId: string, formData: FormData) {
  const amountCents = dollarsToCents(String(formData.get("amount")));
  await depositToTreasury(companyId, amountCents, "Manual treasury deposit");
  revalidatePath("/admin");
}

export async function updateDistributionPreferencesAction(
  employeeId: string,
  formData: FormData,
) {
  const destinationTypes = formData.getAll("destinationType").map(String);
  const percentages = formData.getAll("percentage").map((v) => Number(v));
  const labels = formData.getAll("destinationLabel").map(String);

  // The form always renders one row per destination type; only the rows the
  // employee actually assigned a percentage to are real preferences.
  const preferences = destinationTypes
    .map((destinationType, i) => ({
      destinationType,
      percentage: percentages[i],
      destinationLabel: labels[i],
    }))
    .filter((p) => p.percentage > 0);

  validateDistributionPreferences(preferences);

  await db.$transaction([
    db.distributionPreference.deleteMany({ where: { employeeId } }),
    db.distributionPreference.createMany({
      data: preferences.map((p) => ({ ...p, destinationType: p.destinationType as never, employeeId })),
    }),
  ]);

  revalidatePath(`/employee/${employeeId}`);
}

export async function createInvoiceAction(companyId: string, formData: FormData) {
  const amountCents = dollarsToCents(String(formData.get("amount")));
  const dueDate = new Date(String(formData.get("dueDate")));
  const payeeName = String(formData.get("payeeName") ?? "").trim();
  const employeeId = String(formData.get("employeeId") ?? "").trim();

  await createInvoice({
    companyId,
    amountCents,
    dueDate,
    payeeName: payeeName || undefined,
    employeeId: employeeId || undefined,
  });
  revalidatePath("/admin");
}

export async function sendInvoiceAction(invoiceId: string) {
  await sendInvoice(invoiceId);
  revalidatePath("/admin");
}

export async function payInvoiceAction(invoiceId: string, formData: FormData) {
  const walletAddress = String(formData.get("walletAddress"));
  await payInvoice(invoiceId, walletAddress);
  revalidatePath("/admin");
}

export async function createRecurringScheduleAction(companyId: string, formData: FormData) {
  const label = String(formData.get("label"));
  const frequency = String(formData.get("frequency"));
  const nextRunDate = new Date(String(formData.get("nextRunDate")));

  await db.recurringSchedule.create({
    data: { companyId, label, frequency: frequency as never, nextRunDate },
  });
  revalidatePath("/admin");
}

export async function runDueSchedulesAction() {
  await runDueSchedules();
  revalidatePath("/admin");
}
