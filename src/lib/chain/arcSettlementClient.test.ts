import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getArcSettlementClient, __resetArcSettlementClientForTests } from "./arcSettlementClient";

describe("getArcSettlementClient (mock mode — no CIRCLE_API_KEY/ARC_RPC_URL configured)", () => {
  const originalApiKey = process.env.CIRCLE_API_KEY;
  const originalRpcUrl = process.env.ARC_RPC_URL;

  beforeEach(() => {
    delete process.env.CIRCLE_API_KEY;
    delete process.env.ARC_RPC_URL;
    __resetArcSettlementClientForTests();
  });

  afterEach(() => {
    if (originalApiKey) process.env.CIRCLE_API_KEY = originalApiKey;
    if (originalRpcUrl) process.env.ARC_RPC_URL = originalRpcUrl;
    __resetArcSettlementClientForTests();
  });

  it("settles a normal request successfully with a mock Arc tx hash", async () => {
    const client = getArcSettlementClient();
    const result = await client.settle({
      idempotencyKey: "test-1",
      amountCents: 1_000,
      destinationType: "USDC_WALLET",
      destinationLabel: "0xabc123",
      memo: "test",
    });

    expect(result.status).toBe("SETTLED");
    expect(result.txHash).toMatch(/^arc_mock_/);
    expect(result.settledAt).toBeInstanceOf(Date);
  });

  it("simulates a failure when the destination label contains FAIL", async () => {
    const client = getArcSettlementClient();
    const result = await client.settle({
      idempotencyKey: "test-2",
      amountCents: 1_000,
      destinationType: "BANK_ACCOUNT",
      destinationLabel: "acct-FAIL-demo",
      memo: "test",
    });

    expect(result.status).toBe("FAILED");
    expect(result.failureReason).toBeDefined();
    expect(result.txHash).toBeUndefined();
  });

  it("returns the same memoized client instance across calls", () => {
    expect(getArcSettlementClient()).toBe(getArcSettlementClient());
  });
});
