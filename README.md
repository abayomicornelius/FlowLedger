# FlowLedger

A stablecoin-native payroll and treasury platform. Companies upload payroll,
approve it, and employees get paid in USDC in seconds — split automatically
across a bank account, USDC wallet, savings vault, or investment account,
however each employee chooses. Beyond payroll, FlowLedger handles tax
withholding, contractor invoicing, recurring payroll schedules, and
real-time treasury visibility.

Settlement is designed around **Arc**, Circle's purpose-built USDC L1, via
**Circle's developer platform** (Programmable Wallets / Transfers API).

## What's real vs. mocked

This build has no Circle developer account or Arc RPC credentials attached
to it — those require signing up for a Circle sandbox, which is outside
what this repo can do on its own. Everything **except the actual on-chain
transfer call** is real:

| Layer | Status |
| --- | --- |
| Data model, payroll run creation, tax withholding, distribution splitting | **Real.** Pure, unit-tested logic (`src/lib/tax.ts`, `src/lib/distribution.ts`) — no mocking involved. |
| Treasury ledger (balance tracking, insufficient-funds guard) | **Real.** Every balance change is an append-only ledger entry (`src/lib/treasury.ts`); the balance is a fold over the ledger, not an independently-mutable number. |
| Payroll approval → settlement orchestration | **Real.** `src/lib/payroll.ts` runs the actual flow: check treasury funds → split each employee's net pay → submit one settlement per destination leg → record the result → update statuses. |
| The actual USDC transfer on Arc | **Mocked**, behind one interface (`ArcSettlementClient` in `src/lib/chain/arcSettlementClient.ts`). Every other module calls `getArcSettlementClient()` and never imports a chain SDK directly. |

Nothing in the app "knows" it's running against a mock — swapping in real
settlement is implementing `LiveArcSettlementClient.settle()` /
`getWalletBalance()` in that one file (the class and its constructor
already exist, ready to receive `CIRCLE_API_KEY`/`ARC_RPC_URL`) and setting
those two env vars. No other file changes.

The mock is deterministic, not random: every settlement succeeds with a
fake `arc_mock_...` transaction hash, **unless** the destination label
contains the literal string `FAIL` — a demo hook for exercising the failure
path (a failed leg still gets recorded, marks its line item `FAILED`, and
never touches the treasury balance) without needing a real rejected
transfer.

## Data model

All money is stored as an **integer number of USDC cents**, never a float
or `Decimal` — see the header comment in `prisma/schema.prisma`. This keeps
tax withholding and multi-way distribution splits (which both involve
percentage math) exact: `allocateTax`/`splitNetPay` always floor their
fractional shares and hand the leftover cent(s) to the remainder/largest
share, so nothing is ever silently created or lost. This is covered by
`src/lib/tax.test.ts` / `src/lib/distribution.test.ts`.

```
Company ─┬─ TreasuryAccount ── TreasuryLedgerEntry (append-only)
         ├─ Employee ─┬─ DistributionPreference (bank / USDC wallet / vault / investment, %)
         │            └─ PayrollLineItem ── Transaction (one per destination leg)
         ├─ PayrollRun ── PayrollLineItem
         ├─ Invoice
         └─ RecurringSchedule
```

## Running it locally

```bash
npm install
cp .env.example .env      # SQLite by default — zero config needed
npm run db:push           # create the SQLite schema
npm run db:seed           # seed one demo company, 4 employees, a settled
                           # payroll run, a draft run, an invoice, a schedule
npm run dev
```

Then open:

- `/admin` — company dashboard: treasury balance + deposit, team, payroll
  runs (create → approve → settle), invoices, recurring schedules.
- `/employee` — pick a seeded employee to view their portal: configure how
  their pay splits across destinations, and see their payment history.

There's no login flow in this build (see "Known simplifications" below) —
`/employee` is a plain picker list standing in for what would otherwise be
an authenticated employee session.

## Tests

```bash
npm test          # vitest — tax allocation, distribution splitting,
                   # recurring-schedule date math, mock Arc client
npm run typecheck # tsc --noEmit
npm run build     # next build (also runs eslint)
```

26 unit tests cover every pure calculation in the system: tax rounding
edge cases (0%, 100%, fractional-cent splits), distribution validation
(percentages must sum to exactly 100, remainder-cent handling), recurring
schedule date advancement across month/year boundaries, and the mock
settlement client's success/failure paths.

## Known simplifications (by design, for a first build)

- **No authentication.** `/admin` assumes a single company (the first one
  in the database) and `/employee` is an unauthenticated picker. A real
  deployment needs company-admin auth and per-employee sessions before this
  is safe to expose publicly.
- **Employer tax withholding is tracked, not remitted.** `taxCents` on each
  payroll line item is withheld from the employee's net pay and stays in
  the company's treasury as a recorded liability — there's no "pay the tax
  authority" integration, since that's a distinct, jurisdiction-specific
  integration of its own.
- **CSV payroll upload isn't wired up yet.** `createPayrollRun()` already
  accepts an explicit list of `{ employeeId, grossCents }` line items — a
  CSV importer just needs to parse into that shape and call it; the "upload
  payroll" UI currently defaults to every employee's base salary instead.
- **SQLite, not Postgres**, for zero-config local dev. The schema has no
  SQLite-only features — pointing `DATABASE_URL` at Postgres and rerunning
  `db:push` is the only change needed for a shared/production database.
