import Link from "next/link";
import { db } from "@/lib/db";
import { ensureTreasuryAccount } from "@/lib/treasury";
import { formatCents, formatDate, STATUS_BADGE_CLASS } from "@/lib/format";
import {
  createPayrollRunAction,
  depositTreasuryAction,
  createInvoiceAction,
  sendInvoiceAction,
  payInvoiceAction,
  createRecurringScheduleAction,
  runDueSchedulesAction,
  approvePayrollRunAction,
  settlePayrollRunAction,
} from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const company = await db.company.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!company) {
    return (
      <div className="card">
        <p>
          No company seeded yet. Run <code>npm run db:seed</code> to create demo data.
        </p>
      </div>
    );
  }

  const [treasury, employees, payrollRuns, invoices, recurringSchedules] = await Promise.all([
    ensureTreasuryAccount(company.id),
    db.employee.findMany({ where: { companyId: company.id }, orderBy: { name: "asc" } }),
    db.payrollRun.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "desc" },
      include: { lineItems: true },
    }),
    db.invoice.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "desc" },
      include: { employee: true },
    }),
    db.recurringSchedule.findMany({ where: { companyId: company.id }, orderBy: { nextRunDate: "asc" } }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <span style={{ color: "var(--muted)" }} className="text-sm">
          Company
        </span>
        <h1 className="text-2xl font-bold">{company.name}</h1>
      </div>

      {/* Treasury */}
      <section className="card">
        <h2 className="font-semibold mb-4">Treasury</h2>
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              Available USDC balance
            </p>
            <p className="text-3xl font-bold">{formatCents(treasury.balanceCents)}</p>
          </div>
          <form action={depositTreasuryAction.bind(null, company.id)} className="flex gap-2">
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="Amount (USD)"
              required
              className="input"
              style={{ width: 160 }}
            />
            <button type="submit" className="btn">
              Deposit
            </button>
          </form>
        </div>
      </section>

      {/* Employees */}
      <section className="card">
        <h2 className="font-semibold mb-4">Team ({employees.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Base pay</th>
              <th>Tax rate</th>
              <th>Portal</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => (
              <tr key={e.id}>
                <td>
                  {e.name}
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {e.email}
                  </div>
                </td>
                <td>{e.role}</td>
                <td>{formatCents(e.baseSalaryCents)}</td>
                <td>{(e.taxRateBps / 100).toFixed(1)}%</td>
                <td>
                  <Link href={`/employee/${e.id}`} className="hover:underline text-sm">
                    View →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Payroll */}
      <section className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Payroll Runs</h2>
          <form action={createPayrollRunAction.bind(null, company.id)} className="flex gap-2">
            <input name="payDate" type="date" required className="input" style={{ width: 160 }} />
            <button type="submit" className="btn">
              New payroll run
            </button>
          </form>
        </div>
        <table>
          <thead>
            <tr>
              <th>Pay date</th>
              <th>Status</th>
              <th>Employees</th>
              <th>Total net</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {payrollRuns.map((run) => {
              const totalNet = run.lineItems.reduce((sum, li) => sum + li.netCents, 0);
              return (
                <tr key={run.id}>
                  <td>
                    <Link href={`/admin/payroll/${run.id}`} className="hover:underline">
                      {formatDate(run.payDate)}
                    </Link>
                  </td>
                  <td>
                    <span className={`badge ${STATUS_BADGE_CLASS[run.status]}`}>{run.status}</span>
                  </td>
                  <td>{run.lineItems.length}</td>
                  <td>{formatCents(totalNet)}</td>
                  <td className="flex gap-2">
                    {run.status === "DRAFT" && (
                      <form action={approvePayrollRunAction.bind(null, run.id)}>
                        <button type="submit" className="btn btn-secondary">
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
                  </td>
                </tr>
              );
            })}
            {payrollRuns.length === 0 && (
              <tr>
                <td colSpan={5} style={{ color: "var(--muted)" }}>
                  No payroll runs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Invoices */}
      <section className="card">
        <h2 className="font-semibold mb-4">Invoices</h2>
        <form
          action={createInvoiceAction.bind(null, company.id)}
          className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4"
        >
          <input name="payeeName" placeholder="Vendor / contractor name" className="input" />
          <input name="amount" type="number" min="0" step="0.01" placeholder="Amount (USD)" required className="input" />
          <input name="dueDate" type="date" required className="input" />
          <button type="submit" className="btn">
            Create invoice
          </button>
        </form>
        <table>
          <thead>
            <tr>
              <th>Payee</th>
              <th>Amount</th>
              <th>Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.employee?.name ?? inv.payeeName}</td>
                <td>{formatCents(inv.amountCents)}</td>
                <td>{formatDate(inv.dueDate)}</td>
                <td>
                  <span className={`badge ${STATUS_BADGE_CLASS[inv.status]}`}>{inv.status}</span>
                </td>
                <td className="flex gap-2 items-center">
                  {inv.status === "DRAFT" && (
                    <form action={sendInvoiceAction.bind(null, inv.id)}>
                      <button type="submit" className="btn btn-secondary">
                        Send
                      </button>
                    </form>
                  )}
                  {inv.status === "SENT" && (
                    <form action={payInvoiceAction.bind(null, inv.id)} className="flex gap-2">
                      <input
                        name="walletAddress"
                        placeholder="Payee USDC wallet"
                        required
                        className="input"
                        style={{ width: 160 }}
                      />
                      <button type="submit" className="btn">
                        Pay now
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={5} style={{ color: "var(--muted)" }}>
                  No invoices yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Recurring schedules */}
      <section className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Recurring Payroll Schedules</h2>
          <form action={runDueSchedulesAction}>
            <button type="submit" className="btn btn-secondary">
              Run due schedules now
            </button>
          </form>
        </div>
        <form
          action={createRecurringScheduleAction.bind(null, company.id)}
          className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4"
        >
          <input name="label" placeholder="Label (e.g. Biweekly payroll)" required className="input" />
          <select name="frequency" required className="input">
            <option value="WEEKLY">Weekly</option>
            <option value="BIWEEKLY">Biweekly</option>
            <option value="MONTHLY">Monthly</option>
          </select>
          <input name="nextRunDate" type="date" required className="input" />
          <button type="submit" className="btn">
            Create schedule
          </button>
        </form>
        <table>
          <thead>
            <tr>
              <th>Label</th>
              <th>Frequency</th>
              <th>Next run</th>
              <th>Last run</th>
            </tr>
          </thead>
          <tbody>
            {recurringSchedules.map((s) => (
              <tr key={s.id}>
                <td>{s.label}</td>
                <td>{s.frequency}</td>
                <td>{formatDate(s.nextRunDate)}</td>
                <td>{s.lastRunAt ? formatDate(s.lastRunAt) : "—"}</td>
              </tr>
            ))}
            {recurringSchedules.length === 0 && (
              <tr>
                <td colSpan={4} style={{ color: "var(--muted)" }}>
                  No recurring schedules yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
