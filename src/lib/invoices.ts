import { db } from "@/lib/db";
import { getArcSettlementClient } from "@/lib/chain/arcSettlementClient";
import { postTreasuryLedgerEntry } from "@/lib/treasury";

export interface CreateInvoiceInput {
  companyId: string;
  amountCents: number;
  dueDate: Date;
  employeeId?: string;
  /** Required when there's no FlowLedger employee/contractor record yet. */
  payeeName?: string;
}

export async function createInvoice(input: CreateInvoiceInput) {
  if (input.amountCents <= 0) {
    throw new Error("Invoice amount must be positive.");
  }
  if (!input.employeeId && !input.payeeName) {
    throw new Error("An invoice needs either employeeId or payeeName.");
  }

  return db.invoice.create({
    data: {
      companyId: input.companyId,
      employeeId: input.employeeId,
      payeeName: input.payeeName,
      amountCents: input.amountCents,
      dueDate: input.dueDate,
      status: "DRAFT",
    },
  });
}

export async function sendInvoice(invoiceId: string) {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status !== "DRAFT") {
    throw new Error(`Invoice ${invoiceId} is not DRAFT (currently ${invoice.status}).`);
  }
  return db.invoice.update({ where: { id: invoiceId }, data: { status: "SENT" } });
}

/**
 * Settles an invoice straight to the payee's USDC wallet — invoices don't
 * go through the multi-destination distribution split payroll does; a
 * contractor invoice is paid to whatever single wallet they billed from.
 */
export async function payInvoice(invoiceId: string, payoutWalletAddress: string) {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status !== "SENT") {
    throw new Error(`Invoice ${invoiceId} must be SENT before it can be paid (currently ${invoice.status}).`);
  }

  const arc = getArcSettlementClient();
  const result = await arc.settle({
    idempotencyKey: `invoice:${invoiceId}`,
    amountCents: invoice.amountCents,
    destinationType: "USDC_WALLET",
    destinationLabel: payoutWalletAddress,
    memo: `FlowLedger invoice ${invoiceId}`,
  });

  if (result.status === "SETTLED") {
    await postTreasuryLedgerEntry(invoice.companyId, -invoice.amountCents, `Invoice ${invoiceId} paid`);
    return db.invoice.update({ where: { id: invoiceId }, data: { status: "PAID", paidAt: result.settledAt } });
  }

  return invoice;
}
