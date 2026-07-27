import { describe, it, expect } from "vitest";
import { allocateTax } from "./tax";

describe("allocateTax", () => {
  it("splits gross into tax and net with an exact rate", () => {
    const result = allocateTax(10_000_00, 2_000); // $10,000 gross, 20% tax
    expect(result).toEqual({ grossCents: 10_000_00, taxCents: 2_000_00, netCents: 8_000_00 });
  });

  it("rounds tax down and gives the remainder to net (never loses a cent)", () => {
    const result = allocateTax(100, 3_333); // 33.33% of 100 cents = 33.33, floors to 33
    expect(result.taxCents).toBe(33);
    expect(result.netCents).toBe(67);
    expect(result.taxCents + result.netCents).toBe(result.grossCents);
  });

  it("handles a 0% tax rate", () => {
    expect(allocateTax(50_000, 0)).toEqual({ grossCents: 50_000, taxCents: 0, netCents: 50_000 });
  });

  it("handles a 100% tax rate", () => {
    expect(allocateTax(50_000, 10_000)).toEqual({ grossCents: 50_000, taxCents: 50_000, netCents: 0 });
  });

  it("handles a zero gross amount", () => {
    expect(allocateTax(0, 2_000)).toEqual({ grossCents: 0, taxCents: 0, netCents: 0 });
  });

  it("rejects a negative gross amount", () => {
    expect(() => allocateTax(-1, 0)).toThrow();
  });

  it("rejects a non-integer gross amount", () => {
    expect(() => allocateTax(100.5, 0)).toThrow();
  });

  it("rejects an out-of-range tax rate", () => {
    expect(() => allocateTax(100, -1)).toThrow();
    expect(() => allocateTax(100, 10_001)).toThrow();
  });
});
