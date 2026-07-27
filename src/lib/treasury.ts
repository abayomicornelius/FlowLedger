import { db } from "@/lib/db";

export class InsufficientTreasuryFundsError extends Error {}

/** Ensures a company has a treasury account, creating an empty one if this
 * is its first ever operation. */
export async function ensureTreasuryAccount(companyId: string) {
  return db.treasuryAccount.upsert({
    where: { companyId },
    update: {},
    create: { companyId, balanceCents: 0 },
  });
}

export async function getTreasuryBalance(companyId: string): Promise<number> {
  const account = await ensureTreasuryAccount(companyId);
  return account.balanceCents;
}

/**
 * Applies a signed ledger entry (positive = deposit, negative = payout) and
 * updates the running balance in the same transaction, so the balance is
 * always a fold over the ledger rather than an independently-mutable value.
 * Throws InsufficientTreasuryFundsError instead of allowing a negative
 * balance — payroll settlement must fail fast, not overdraw.
 */
export async function postTreasuryLedgerEntry(
  companyId: string,
  amountCents: number,
  reason: string,
): Promise<void> {
  await db.$transaction(async (tx) => {
    const account = await tx.treasuryAccount.upsert({
      where: { companyId },
      update: {},
      create: { companyId, balanceCents: 0 },
    });

    const newBalance = account.balanceCents + amountCents;
    if (newBalance < 0) {
      throw new InsufficientTreasuryFundsError(
        `Treasury balance ${account.balanceCents} is insufficient to cover ${-amountCents} (${reason}).`,
      );
    }

    await tx.treasuryLedgerEntry.create({
      data: { companyId, amountCents, reason },
    });
    await tx.treasuryAccount.update({
      where: { companyId },
      data: { balanceCents: newBalance },
    });
  });
}

/** Deposits funds into a company's treasury (e.g. a funding top-up before
 * running payroll). Always succeeds — a deposit can't ever overdraw. */
export async function depositToTreasury(companyId: string, amountCents: number, reason: string) {
  if (amountCents <= 0) {
    throw new Error("Deposit amount must be positive.");
  }
  await postTreasuryLedgerEntry(companyId, amountCents, reason);
}
