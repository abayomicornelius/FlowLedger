/**
 * Demo data: one company, four employees with distribution preferences, a
 * completed payroll run (already settled through the mock Arc client so
 * the UI has real transaction history to show), a draft run ready to
 * approve, an invoice, and a recurring schedule.
 */
import { db } from "../src/lib/db";
import { createPayrollRun, approvePayrollRun, settlePayrollRun } from "../src/lib/payroll";
import { depositToTreasury } from "../src/lib/treasury";
import { createInvoice, sendInvoice } from "../src/lib/invoices";

async function main() {
  await db.transaction.deleteMany();
  await db.payrollLineItem.deleteMany();
  await db.payrollRun.deleteMany();
  await db.distributionPreference.deleteMany();
  await db.invoice.deleteMany();
  await db.recurringSchedule.deleteMany();
  await db.treasuryLedgerEntry.deleteMany();
  await db.treasuryAccount.deleteMany();
  await db.employee.deleteMany();
  await db.company.deleteMany();

  const company = await db.company.create({
    data: { name: "Aurora Robotics Inc." },
  });

  const [amara, dayo, priya, felix] = await Promise.all([
    db.employee.create({
      data: {
        companyId: company.id,
        name: "Amara Chukwu",
        email: "amara@aurora-robotics.example",
        role: "ADMIN",
        baseSalaryCents: 9_500_00,
        taxRateBps: 2_200,
      },
    }),
    db.employee.create({
      data: {
        companyId: company.id,
        name: "Dayo Fashola",
        email: "dayo@aurora-robotics.example",
        role: "EMPLOYEE",
        baseSalaryCents: 7_200_00,
        taxRateBps: 1_800,
      },
    }),
    db.employee.create({
      data: {
        companyId: company.id,
        name: "Priya Ramaswamy",
        email: "priya@aurora-robotics.example",
        role: "EMPLOYEE",
        baseSalaryCents: 8_100_00,
        taxRateBps: 2_000,
      },
    }),
    db.employee.create({
      data: {
        companyId: company.id,
        name: "Felix Otieno",
        email: "felix@aurora-robotics.example",
        role: "CONTRACTOR",
        baseSalaryCents: 4_500_00,
        taxRateBps: 0,
      },
    }),
  ]);

  await db.distributionPreference.createMany({
    data: [
      { employeeId: amara.id, destinationType: "BANK_ACCOUNT", percentage: 70, destinationLabel: "GTBank ****4821" },
      { employeeId: amara.id, destinationType: "USDC_WALLET", percentage: 30, destinationLabel: "0xA1B2...9F3e" },

      { employeeId: dayo.id, destinationType: "BANK_ACCOUNT", percentage: 50, destinationLabel: "Access Bank ****1190" },
      { employeeId: dayo.id, destinationType: "SAVINGS_VAULT", percentage: 30, destinationLabel: "FlowLedger 6mo vault" },
      { employeeId: dayo.id, destinationType: "USDC_WALLET", percentage: 20, destinationLabel: "0xD4e5...77Ab" },

      { employeeId: priya.id, destinationType: "INVESTMENT_ACCOUNT", percentage: 40, destinationLabel: "FlowLedger index fund" },
      { employeeId: priya.id, destinationType: "BANK_ACCOUNT", percentage: 60, destinationLabel: "HDFC ****0093" },

      { employeeId: felix.id, destinationType: "USDC_WALLET", percentage: 100, destinationLabel: "0xFE1x...C002" },
    ],
  });

  await depositToTreasury(company.id, 100_000_00, "Initial funding round");

  // A completed payroll run with real settlement history.
  const completedRun = await createPayrollRun(company.id, new Date("2026-06-30"));
  await approvePayrollRun(completedRun.id);
  await settlePayrollRun(completedRun.id);

  // A draft run for the demo viewer to approve/settle themselves.
  await createPayrollRun(company.id, new Date("2026-07-31"));

  await db.recurringSchedule.create({
    data: {
      companyId: company.id,
      label: "Monthly payroll",
      frequency: "MONTHLY",
      nextRunDate: new Date("2026-08-31"),
    },
  });

  const invoice = await createInvoice({
    companyId: company.id,
    employeeId: felix.id,
    amountCents: 1_800_00,
    dueDate: new Date("2026-07-15"),
  });
  await sendInvoice(invoice.id);

  console.log(`Seeded company ${company.name} (${company.id}) with 4 employees.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
