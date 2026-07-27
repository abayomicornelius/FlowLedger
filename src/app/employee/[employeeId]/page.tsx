import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatCents, formatDate, STATUS_BADGE_CLASS } from "@/lib/format";
import { updateDistributionPreferencesAction } from "@/lib/actions";

export const dynamic = "force-dynamic";

const DESTINATION_TYPES = [
  { value: "BANK_ACCOUNT", label: "Bank account" },
  { value: "USDC_WALLET", label: "USDC wallet" },
  { value: "SAVINGS_VAULT", label: "Savings vault" },
  { value: "INVESTMENT_ACCOUNT", label: "Investment account" },
] as const;

export default async function EmployeePortalPage({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}) {
  const { employeeId } = await params;

  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    include: {
      company: true,
      distributionPreferences: true,
      payrollLineItems: {
        include: { payrollRun: true, transactions: true },
        orderBy: { id: "desc" },
      },
    },
  });

  if (!employee) notFound();

  const preferenceByType = new Map(
    employee.distributionPreferences.map((p) => [p.destinationType, p]),
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/employee" className="text-sm hover:underline" style={{ color: "var(--muted)" }}>
          ← All employees
        </Link>
        <h1 className="text-2xl font-bold mt-2">{employee.name}</h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          {employee.company.name} — {employee.role}
        </p>
      </div>

      <section className="card">
        <h2 className="font-semibold mb-2">How I get paid</h2>
        <p className="text-sm mb-4" style={{ color: "var(--muted)" }}>
          Split your net pay across as many destinations as you like — percentages must add up to
          100%.
        </p>
        <form action={updateDistributionPreferencesAction.bind(null, employee.id)}>
          <table>
            <thead>
              <tr>
                <th>Destination</th>
                <th>Percentage</th>
                <th>Account / wallet / vault label</th>
              </tr>
            </thead>
            <tbody>
              {DESTINATION_TYPES.map((dt) => {
                const existing = preferenceByType.get(dt.value);
                return (
                  <tr key={dt.value}>
                    <td>
                      {dt.label}
                      <input type="hidden" name="destinationType" value={dt.value} />
                    </td>
                    <td style={{ width: 120 }}>
                      <input
                        type="number"
                        name="percentage"
                        min={0}
                        max={100}
                        defaultValue={existing?.percentage ?? 0}
                        className="input"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        name="destinationLabel"
                        defaultValue={existing?.destinationLabel ?? ""}
                        placeholder="e.g. Chase ****1234, or 0xabc…"
                        className="input"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button type="submit" className="btn mt-4">
            Save distribution preferences
          </button>
        </form>
      </section>

      <section className="card">
        <h2 className="font-semibold mb-4">Payment history</h2>
        <table>
          <thead>
            <tr>
              <th>Pay date</th>
              <th>Gross</th>
              <th>Tax</th>
              <th>Net</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {employee.payrollLineItems.map((li) => (
              <tr key={li.id}>
                <td>{formatDate(li.payrollRun.payDate)}</td>
                <td>{formatCents(li.grossCents)}</td>
                <td>{formatCents(li.taxCents)}</td>
                <td>{formatCents(li.netCents)}</td>
                <td>
                  <span className={`badge ${STATUS_BADGE_CLASS[li.status]}`}>{li.status}</span>
                </td>
              </tr>
            ))}
            {employee.payrollLineItems.length === 0 && (
              <tr>
                <td colSpan={5} style={{ color: "var(--muted)" }}>
                  No payments yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
