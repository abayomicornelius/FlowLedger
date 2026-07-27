/**
 * Shared types for the Arc/Circle settlement layer. Every payout — payroll,
 * invoice, recurring — ultimately becomes one `SettlementRequest` per
 * destination leg, submitted through `ArcSettlementClient`.
 */

export type SettlementDestinationType =
  | "BANK_ACCOUNT"
  | "USDC_WALLET"
  | "SAVINGS_VAULT"
  | "INVESTMENT_ACCOUNT";

export interface SettlementRequest {
  /** Idempotency key — the same request submitted twice must settle once. */
  idempotencyKey: string;
  amountCents: number;
  destinationType: SettlementDestinationType;
  /** Wallet address, masked account number, or vault id. */
  destinationLabel: string;
  memo: string;
}

export interface SettlementResult {
  status: "SETTLED" | "FAILED";
  /** Arc transaction hash. Present only when status is SETTLED. */
  txHash?: string;
  /** Populated only when status is FAILED. */
  failureReason?: string;
  settledAt: Date;
}

export interface WalletBalance {
  walletId: string;
  balanceCents: number;
}
