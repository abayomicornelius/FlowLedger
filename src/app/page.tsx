import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 py-12">
        <span className="badge badge-good w-fit">Built on Arc &middot; Powered by Circle</span>
        <h1 className="text-4xl font-bold max-w-2xl">
          Global payroll and treasury, settled instantly in USDC.
        </h1>
        <p className="max-w-2xl" style={{ color: "var(--muted)" }}>
          Upload payroll, approve it, and employees get paid in seconds instead of days — split
          automatically across their bank account, USDC wallet, savings vault, or investment
          account, however they choose. No correspondent banks, no multi-day settlement.
        </p>
        <div className="flex gap-3 mt-2">
          <Link href="/admin" className="btn">
            Open Company Dashboard
          </Link>
          <Link href="/employee" className="btn btn-secondary">
            Open Employee Portal
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <h3 className="font-semibold mb-2">Instant settlement</h3>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Payroll runs settle in USDC on Arc with sub-second finality instead of multi-day
            international wire transfers.
          </p>
        </div>
        <div className="card">
          <h3 className="font-semibold mb-2">Employee-controlled distribution</h3>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Each employee splits their own net pay across a bank account, USDC wallet, savings
            vault, and investment account — simultaneously, in whatever proportions they choose.
          </p>
        </div>
        <div className="card">
          <h3 className="font-semibold mb-2">A financial operating system</h3>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Automated tax withholding, contractor invoicing, recurring payroll schedules, and
            real-time treasury visibility, all in one place.
          </p>
        </div>
      </section>
    </div>
  );
}
