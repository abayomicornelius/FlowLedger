import { describe, it, expect } from "vitest";
import {
  splitNetPay,
  validateDistributionPreferences,
  InvalidDistributionError,
} from "./distribution";

describe("validateDistributionPreferences", () => {
  it("accepts preferences that sum to exactly 100", () => {
    expect(() =>
      validateDistributionPreferences([
        { destinationType: "BANK_ACCOUNT", percentage: 60, destinationLabel: "acct-1" },
        { destinationType: "USDC_WALLET", percentage: 40, destinationLabel: "0xabc" },
      ]),
    ).not.toThrow();
  });

  it("rejects preferences that sum under 100", () => {
    expect(() =>
      validateDistributionPreferences([
        { destinationType: "BANK_ACCOUNT", percentage: 60, destinationLabel: "acct-1" },
      ]),
    ).toThrow(InvalidDistributionError);
  });

  it("rejects preferences that sum over 100", () => {
    expect(() =>
      validateDistributionPreferences([
        { destinationType: "BANK_ACCOUNT", percentage: 60, destinationLabel: "acct-1" },
        { destinationType: "USDC_WALLET", percentage: 50, destinationLabel: "0xabc" },
      ]),
    ).toThrow(InvalidDistributionError);
  });

  it("rejects an empty preference list", () => {
    expect(() => validateDistributionPreferences([])).toThrow(InvalidDistributionError);
  });

  it("rejects a zero or negative percentage", () => {
    expect(() =>
      validateDistributionPreferences([
        { destinationType: "BANK_ACCOUNT", percentage: 0, destinationLabel: "acct-1" },
        { destinationType: "USDC_WALLET", percentage: 100, destinationLabel: "0xabc" },
      ]),
    ).toThrow(InvalidDistributionError);
  });
});

describe("splitNetPay", () => {
  it("splits an even amount across two destinations proportionally", () => {
    const legs = splitNetPay(10_000, [
      { destinationType: "BANK_ACCOUNT", percentage: 70, destinationLabel: "acct-1" },
      { destinationType: "USDC_WALLET", percentage: 30, destinationLabel: "0xabc" },
    ]);
    expect(legs).toEqual([
      { destinationType: "BANK_ACCOUNT", destinationLabel: "acct-1", amountCents: 7_000 },
      { destinationType: "USDC_WALLET", destinationLabel: "0xabc", amountCents: 3_000 },
    ]);
  });

  it("never drops a cent to rounding — legs always sum to netCents", () => {
    // 100 split 3 ways at 33/33/34 produces fractional cents at 33% of 100.
    const legs = splitNetPay(100, [
      { destinationType: "BANK_ACCOUNT", percentage: 33, destinationLabel: "a" },
      { destinationType: "USDC_WALLET", percentage: 33, destinationLabel: "b" },
      { destinationType: "SAVINGS_VAULT", percentage: 34, destinationLabel: "c" },
    ]);
    const total = legs.reduce((sum, leg) => sum + leg.amountCents, 0);
    expect(total).toBe(100);
  });

  it("gives the rounding remainder to the largest leg", () => {
    const legs = splitNetPay(100, [
      { destinationType: "BANK_ACCOUNT", percentage: 33, destinationLabel: "a" },
      { destinationType: "USDC_WALLET", percentage: 33, destinationLabel: "b" },
      { destinationType: "SAVINGS_VAULT", percentage: 34, destinationLabel: "c" },
    ]);
    // floor(33) = 33, floor(33) = 33, floor(34) = 34 -> already sums to 100, no remainder case here.
    // Use a case that actually produces a remainder:
    const legs2 = splitNetPay(10, [
      { destinationType: "BANK_ACCOUNT", percentage: 33, destinationLabel: "a" },
      { destinationType: "USDC_WALLET", percentage: 33, destinationLabel: "b" },
      { destinationType: "SAVINGS_VAULT", percentage: 34, destinationLabel: "c" },
    ]);
    // floor(3.3)=3, floor(3.3)=3, floor(3.4)=3 -> allocated=9, remainder=1 goes
    // to the first leg among the tied maximums (index 0).
    expect(legs2.reduce((s, l) => s + l.amountCents, 0)).toBe(10);
    expect(legs2[0].amountCents).toBe(4);
    expect(legs).toBeDefined();
  });

  it("handles a single 100% destination", () => {
    const legs = splitNetPay(5_000, [
      { destinationType: "INVESTMENT_ACCOUNT", percentage: 100, destinationLabel: "vault-1" },
    ]);
    expect(legs).toEqual([
      { destinationType: "INVESTMENT_ACCOUNT", destinationLabel: "vault-1", amountCents: 5_000 },
    ]);
  });

  it("handles a zero net amount", () => {
    const legs = splitNetPay(0, [
      { destinationType: "BANK_ACCOUNT", percentage: 50, destinationLabel: "a" },
      { destinationType: "USDC_WALLET", percentage: 50, destinationLabel: "b" },
    ]);
    expect(legs.every((leg) => leg.amountCents === 0)).toBe(true);
  });
});
