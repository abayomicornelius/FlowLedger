/**
 * Tax allocation. All amounts are integer USDC cents; `taxRateBps` is basis
 * points (100 bps = 1%) so rates like 22.5% are representable exactly
 * without floating point, matching how the rest of FlowLedger's money math
 * works (see prisma/schema.prisma's header comment).
 */

export interface TaxAllocation {
  grossCents: number;
  taxCents: number;
  netCents: number;
}

const BPS_DENOMINATOR = 10_000;

/**
 * Splits a gross amount into tax withheld and net pay. Rounds the tax
 * portion down (favoring the employee by a fraction of a cent rather than
 * the platform) and derives net as the remainder, so gross always exactly
 * equals taxCents + netCents with no rounding leak.
 */
export function allocateTax(grossCents: number, taxRateBps: number): TaxAllocation {
  if (!Number.isInteger(grossCents) || grossCents < 0) {
    throw new Error("grossCents must be a non-negative integer");
  }
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > BPS_DENOMINATOR) {
    throw new Error("taxRateBps must be an integer between 0 and 10000");
  }

  const taxCents = Math.floor((grossCents * taxRateBps) / BPS_DENOMINATOR);
  const netCents = grossCents - taxCents;

  return { grossCents, taxCents, netCents };
}
