import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function EmployeePickerPage() {
  const employees = await db.employee.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Employee Portal</h1>
      <p style={{ color: "var(--muted)" }}>
        This demo has no login flow — pick a seeded employee below to view their portal.
      </p>
      <div className="card">
        <ul className="flex flex-col gap-2">
          {employees.map((e) => (
            <li key={e.id}>
              <Link href={`/employee/${e.id}`} className="hover:underline">
                {e.name} — <span style={{ color: "var(--muted)" }}>{e.role}</span>
              </Link>
            </li>
          ))}
          {employees.length === 0 && (
            <li style={{ color: "var(--muted)" }}>No employees seeded yet.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
