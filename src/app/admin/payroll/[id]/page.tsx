import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatCents, formatDate, STATUS_BADGE_CLASS } from "@/lib/format";
import { approvePayrollRunAction, settlePayrollRunAction } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function PayrollRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const run = await db.payrollRun.findUnique({
    where: { id },
    include: {
      company: true,
      lineItems: {
        include: { employee: true, transactions: true },
      },
    },
  });

  if (!run) notFound();

  const totals = run.lineItems.reduce(
    (acc, li) => ({
      gross: acc.gross + li.grossCents,
      tax: acc.tax + li.taxCents,
      net: acc.net + li.netCents,
    }),
    { gross: 0, tax: 0, net: 0 },
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin" className="text-sm hover:underline" style={{ color: "var(--muted)" }}>
          ← Back to dashboard
        </Link>
        <div className="flex items-center gap-3 mt-2">
          <h1 className="text-2xl font-bold">Payroll — {formatDate(run.payDate)}</h1>
          <span className={`badge ${STATUS_BADGE_CLASS[run.status]}`}>{run.status}</span>
        </div>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          {run.company.name}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card">
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Total gross
          </p>
          <p className="text-xl font-bold">{formatCents(totals.gross)}</p>
        </div>
        <div className="card">
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Tax withheld
          </p>
          <p className="text-xl font-bold">{formatCents(totals.tax)}</p>
        </div>
        <div className="card">
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Total net paid
          </p>
          <p className="text-xl font-bold">{formatCents(totals.net)}</p>
        </div>
      </div>

      <div className="flex gap-2">
        {run.status === "DRAFT" && (
          <form action={approvePayrollRunAction.bind(null, run.id)}>
            <button type="submit" className="btn">
              Approve
            </button>
          </form>
        )}
        {run.status === "APPROVED" && (
          <form action={settlePayrollRunAction.bind(null, run.id)}>
            <button type="submit" className="btn">
              Settle now
            </button>
          </form>
        )}
      </div>

      <section className="card">
        <h2 className="font-semibold mb-4">Line items</h2>
        {run.lineItems.map((li) => (
          <div key={li.id} className="mb-4 pb-4" style={{ borderBottom: "1px solid var(--border)" }}>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-semibold">{li.employee.name}</p>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Gross {formatCents(li.grossCents)} — Tax {formatCents(li.taxCents)} — Net{" "}
                  {formatCents(li.netCents)}
                </p>
              </div>
              <span className={`badge ${STATUS_BADGE_CLASS[li.status]}`}>{li.status}</span>
            </div>
            {li.transactions.length > 0 && (
              <table className="mt-2">
                <thead>
                  <tr>
                    <th>Destination</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Tx hash</th>
                  </tr>
                </thead>
                <tbody>
                  {li.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        {tx.destinationType} — {tx.destinationLabel}
                      </td>
                      <td>{formatCents(tx.amountCents)}</td>
                      <td>
                        <span className={`badge ${STATUS_BADGE_CLASS[tx.status]}`}>{tx.status}</span>
                      </td>
                      <td className="text-xs" style={{ color: "var(--muted)" }}>
                        {tx.txHash ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
