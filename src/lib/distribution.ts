/**
 * Splits one employee's net pay across their configured destinations
 * (bank account, USDC wallet, savings vault, investment account —
 * simultaneously, in whatever proportions they've chosen).
 */

export interface DistributionPreferenceInput {
  destinationType: string;
  percentage: number;
  destinationLabel: string;
}

export interface DistributionLeg {
  destinationType: string;
  destinationLabel: string;
  amountCents: number;
}

export class InvalidDistributionError extends Error {}

/** Percentages across one employee's preferences must sum to exactly 100. */
export function validateDistributionPreferences(
  preferences: DistributionPreferenceInput[],
): void {
  if (preferences.length === 0) {
    throw new InvalidDistributionError("At least one distribution destination is required.");
  }
  const total = preferences.reduce((sum, p) => sum + p.percentage, 0);
  if (total !== 100) {
    throw new InvalidDistributionError(
      `Distribution percentages must sum to 100 (got ${total}).`,
    );
  }
  for (const p of preferences) {
    if (!Number.isInteger(p.percentage) || p.percentage <= 0 || p.percentage > 100) {
      throw new InvalidDistributionError(
        `Each destination's percentage must be an integer between 1 and 100 (got ${p.percentage}).`,
      );
    }
  }
}

/**
 * Splits `netCents` across the given preferences. Every leg's share is
 * rounded down; any remainder left over from rounding (at most
 * `preferences.length - 1` cents) is added to the largest leg so the legs
 * always sum to exactly `netCents` — no cent is ever created or lost.
 */
export function splitNetPay(
  netCents: number,
  preferences: DistributionPreferenceInput[],
): DistributionLeg[] {
  validateDistributionPreferences(preferences);

  const legs: DistributionLeg[] = preferences.map((p) => ({
    destinationType: p.destinationType,
    destinationLabel: p.destinationLabel,
    amountCents: Math.floor((netCents * p.percentage) / 100),
  }));

  const allocated = legs.reduce((sum, leg) => sum + leg.amountCents, 0);
  const remainder = netCents - allocated;

  if (remainder > 0) {
    const largestLegIndex = legs.reduce(
      (maxIdx, leg, idx) => (leg.amountCents > legs[maxIdx].amountCents ? idx : maxIdx),
      0,
    );
    legs[largestLegIndex] = {
      ...legs[largestLegIndex],
      amountCents: legs[largestLegIndex].amountCents + remainder,
    };
  }

  return legs;
}
