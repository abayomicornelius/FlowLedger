import { db } from "@/lib/db";
import { allocateTax } from "@/lib/tax";
import { splitNetPay } from "@/lib/distribution";
import { getArcSettlementClient } from "@/lib/chain/arcSettlementClient";
import { postTreasuryLedgerEntry, InsufficientTreasuryFundsError } from "@/lib/treasury";

export { InsufficientTreasuryFundsError };

export interface PayrollLineItemInput {
  employeeId: string;
  /** Overrides the employee's default baseSalaryCents for this run only —
   * e.g. a contractor invoice amount or a one-off bonus run. */
  grossCents?: number;
}

/**
 * Creates a DRAFT payroll run. With no explicit line items, defaults to
 * every employee at the company at their configured base salary — the
 * "upload their payroll" step collapses to "use what's on file" until a
 * real CSV importer is wired to pass explicit `lineItems`.
 */
export async function createPayrollRun(
  companyId: string,
  payDate: Date,
  lineItems?: PayrollLineItemInput[],
) {
  const inputs =
    lineItems ??
    (
      await db.employee.findMany({
        where: { companyId },
        select: { id: true, baseSalaryCents: true },
      })
    ).map((e) => ({ employeeId: e.id, grossCents: e.baseSalaryCents }));

  if (inputs.length === 0) {
    throw new Error("Cannot create a payroll run with no employees/line items.");
  }

  const employees = await db.employee.findMany({
    where: { id: { in: inputs.map((i) => i.employeeId) } },
  });
  const employeeById = new Map(employees.map((e) => [e.id, e]));

  return db.payrollRun.create({
    data: {
      companyId,
      payDate,
      status: "DRAFT",
      lineItems: {
        create: inputs.map((input) => {
          const employee = employeeById.get(input.employeeId);
          if (!employee) {
            throw new Error(`Employee ${input.employeeId} not found.`);
          }
          const gross = input.grossCents ?? employee.baseSalaryCents;
          const { grossCents, taxCents, netCents } = allocateTax(gross, employee.taxRateBps);
          return {
            employeeId: employee.id,
            grossCents,
            taxCents,
            netCents,
            status: "PENDING",
          };
        }),
      },
    },
    include: { lineItems: true },
  });
}

export async function approvePayrollRun(payrollRunId: string) {
  const run = await db.payrollRun.findUniqueOrThrow({ where: { id: payrollRunId } });
  if (run.status !== "DRAFT") {
    throw new Error(`Payroll run ${payrollRunId} is not in DRAFT status (currently ${run.status}).`);
  }
  return db.payrollRun.update({
    where: { id: payrollRunId },
    data: { status: "APPROVED", approvedAt: new Date() },
  });
}

/**
 * Settles an APPROVED payroll run: for each line item, splits net pay
 * across the employee's distribution preferences and submits one
 * settlement per leg via the Arc client. Employer tax withholding
 * (`taxCents`) is not itself paid out anywhere in this build — it stays in
 * the company's treasury as a tracked liability pending a real remittance
 * integration, so only the net amounts actually leave the treasury balance.
 *
 * Fails fast (before submitting anything) if the treasury can't cover the
 * total net payout, rather than partially settling a run the company can't
 * actually afford.
 */
export async function settlePayrollRun(payrollRunId: string) {
  const run = await db.payrollRun.findUniqueOrThrow({
    where: { id: payrollRunId },
    include: { lineItems: { include: { employee: { include: { distributionPreferences: true } } } } },
  });
  if (run.status !== "APPROVED") {
    throw new Error(`Payroll run ${payrollRunId} is not APPROVED (currently ${run.status}).`);
  }

  const totalNetCents = run.lineItems.reduce((sum, li) => sum + li.netCents, 0);
  const treasury = await db.treasuryAccount.findUnique({ where: { companyId: run.companyId } });
  if (!treasury || treasury.balanceCents < totalNetCents) {
    throw new InsufficientTreasuryFundsError(
      `Treasury balance (${treasury?.balanceCents ?? 0}) is insufficient to settle payroll run ` +
        `${payrollRunId} (needs ${totalNetCents}). Deposit funds before approving/settling.`,
    );
  }

  await db.payrollRun.update({ where: { id: payrollRunId }, data: { status: "SETTLING" } });

  const arc = getArcSettlementClient();
  let anyFailed = false;

  for (const lineItem of run.lineItems) {
    const preferences = lineItem.employee.distributionPreferences;
    if (preferences.length === 0) {
      await db.payrollLineItem.update({
        where: { id: lineItem.id },
        data: { status: "FAILED" },
      });
      anyFailed = true;
      continue;
    }

    const legs = splitNetPay(lineItem.netCents, preferences);
    let lineItemFailed = false;

    for (const leg of legs) {
      const result = await arc.settle({
        idempotencyKey: `${lineItem.id}:${leg.destinationType}:${leg.destinationLabel}`,
        amountCents: leg.amountCents,
        destinationType: leg.destinationType as never,
        destinationLabel: leg.destinationLabel,
        memo: `FlowLedger payroll ${run.id} — ${lineItem.employeeId}`,
      });

      await db.transaction.create({
        data: {
          payrollLineItemId: lineItem.id,
          destinationType: leg.destinationType as never,
          destinationLabel: leg.destinationLabel,
          amountCents: leg.amountCents,
          status: result.status,
          txHash: result.txHash,
          settledAt: result.status === "SETTLED" ? result.settledAt : null,
        },
      });

      if (result.status === "SETTLED") {
        await postTreasuryLedgerEntry(
          run.companyId,
          -leg.amountCents,
          `Payroll ${run.id} settlement to ${leg.destinationType}`,
        );
      } else {
        lineItemFailed = true;
      }
    }

    await db.payrollLineItem.update({
      where: { id: lineItem.id },
      data: { status: lineItemFailed ? "FAILED" : "SETTLED" },
    });
    if (lineItemFailed) anyFailed = true;
  }

  return db.payrollRun.update({
    where: { id: payrollRunId },
    data: {
      status: anyFailed ? "FAILED" : "COMPLETED",
      settledAt: new Date(),
    },
    include: { lineItems: { include: { transactions: true } } },
  });
}
