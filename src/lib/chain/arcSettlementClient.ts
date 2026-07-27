/**
 * Arc/Circle settlement client (issue: FlowLedger core payments layer).
 *
 * FlowLedger settles every payout in USDC on Arc, Circle's purpose-built L1,
 * using Circle's developer platform (wallets + transfers API) as the
 * off-chain-friendly interface to it. This module is the ONLY place that
 * talks to Arc/Circle — every other module (payroll, invoices, recurring
 * schedules) calls `getArcSettlementClient()` and never imports an SDK
 * directly, so swapping the mock for the real thing is a one-file change.
 *
 * Today this always returns the mock implementation: there is no live
 * Circle API key or Arc RPC endpoint configured for this build (those
 * require a Circle developer account and sandbox/production credentials
 * this repo doesn't have). The real implementation is stubbed below with
 * the exact shape it needs — wiring it up is "fill in the two fetch calls,"
 * not "redesign the interface."
 */
import { randomUUID } from "crypto";
import type { SettlementRequest, SettlementResult, WalletBalance } from "./types";

export interface ArcSettlementClient {
  /** Submits one settlement leg. Never throws for a business-logic failure
   * (insufficient funds upstream, invalid destination) — those come back
   * as `{ status: "FAILED" }` so callers always get a result to persist. */
  settle(request: SettlementRequest): Promise<SettlementResult>;
  getWalletBalance(walletId: string): Promise<WalletBalance>;
}

/**
 * Deterministic mock: every settlement "succeeds" with a fake Arc-shaped
 * transaction hash after a short simulated delay, unless the destination
 * label contains the literal string "FAIL" (a demo hook for exercising the
 * failure path without needing a real rejected transfer).
 */
class MockArcSettlementClient implements ArcSettlementClient {
  async settle(request: SettlementRequest): Promise<SettlementResult> {
    await new Promise((resolve) => setTimeout(resolve, 50));

    if (request.destinationLabel.includes("FAIL")) {
      return {
        status: "FAILED",
        failureReason: "Destination rejected the transfer (simulated failure for demo purposes).",
        settledAt: new Date(),
      };
    }

    return {
      status: "SETTLED",
      txHash: `arc_mock_${randomUUID().replace(/-/g, "")}`,
      settledAt: new Date(),
    };
  }

  async getWalletBalance(walletId: string): Promise<WalletBalance> {
    return { walletId, balanceCents: 0 };
  }
}

/**
 * Real implementation shape — NOT wired up (no credentials in this repo).
 * Circle's Programmable Wallets API issues transfers keyed by an
 * idempotency key exactly like `SettlementRequest.idempotencyKey`; Arc's
 * sub-second finality means the transfer's terminal state is available
 * synchronously in the response rather than requiring a poll loop like
 * slower L1s.
 */
class LiveArcSettlementClient implements ArcSettlementClient {
  constructor(
    private readonly circleApiKey: string,
    private readonly arcRpcUrl: string,
  ) {}

  async settle(): Promise<SettlementResult> {
    throw new Error(
      "LiveArcSettlementClient is not implemented — set CIRCLE_API_KEY/ARC_RPC_URL only once " +
        "Circle sandbox credentials and the real transfers-API call are wired in here.",
    );
  }

  async getWalletBalance(): Promise<WalletBalance> {
    throw new Error("LiveArcSettlementClient is not implemented.");
  }
}

let cachedClient: ArcSettlementClient | undefined;

export function getArcSettlementClient(): ArcSettlementClient {
  if (cachedClient) return cachedClient;

  const circleApiKey = process.env.CIRCLE_API_KEY;
  const arcRpcUrl = process.env.ARC_RPC_URL;

  cachedClient =
    circleApiKey && arcRpcUrl
      ? new LiveArcSettlementClient(circleApiKey, arcRpcUrl)
      : new MockArcSettlementClient();

  return cachedClient;
}

/** Test-only hook to reset the memoized client between test cases. */
export function __resetArcSettlementClientForTests(): void {
  cachedClient = undefined;
}
