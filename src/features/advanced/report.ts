import type { Expense } from "@/features/finance/model";
import type { Transfer } from "@/features/finance/settlements";
import type { Entry } from "@/features/productivity/model";

type ReportExpense = Pick<Expense, "title" | "category" | "spent_on" | "amount_idr" | "pending"> &
  Partial<Pick<Expense, "voided">>;
export type ReportInput = {
  name: string;
  expenses?: ReportExpense[];
  settlements?: Pick<Transfer, "status" | "amount_idr" | "updated_at">[];
  productivity?: Pick<Entry, "id" | "module_key" | "title" | "category" | "amount_idr">[];
};
const zero = BigInt(0);
const sum = <T extends { amount_idr: number }>(rows: T[]) =>
  rows.reduce((total, row) => total + BigInt(row.amount_idr), zero);

function groupBy<T extends { amount_idr: number }>(rows: T[], labelOf: (row: T) => string) {
  const groups = new Map<string, bigint>();
  for (const row of rows) {
    const label = labelOf(row);
    groups.set(label, (groups.get(label) ?? zero) + BigInt(row.amount_idr));
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([label, amount]) => ({ label, amount }));
}

export function financialReport(data: ReportInput, from: string, to: string) {
  const inPeriod = (date: string) => (!from || date >= from) && (!to || date <= to);
  const recorded = (data.expenses ?? []).filter((row) => !row.voided && !row.pending);
  const expenses = recorded.filter((row) => inPeriod(row.spent_on));
  const transfers = (data.settlements ?? []).filter((row) => inPeriod(row.updated_at.slice(0, 10)));
  const confirmed = transfers.filter((row) => row.status === "confirmed");
  const submitted = transfers.filter((row) => row.status === "submitted");
  const category = (row: { category: string }) => row.category.trim().toLowerCase();
  const lifetimeByCategory = new Map(groupBy(recorded, category).map(({ label, amount }) => [label, amount]));
  const total = sum(recorded);
  const budgets = (data.productivity ?? []).flatMap((entry) => {
    if (entry.module_key !== "budget" || entry.amount_idr == null) return [];
    const planned = BigInt(entry.amount_idr);
    const actual = entry.category ? lifetimeByCategory.get(entry.category.trim().toLowerCase()) ?? zero : total;
    return [{ id: entry.id, label: entry.category ?? entry.title, planned, actual, remaining: planned - actual }];
  });
  return {
    expenses,
    recorded: sum(expenses),
    confirmed: sum(confirmed),
    awaiting: sum(submitted),
    confirmedCount: confirmed.length,
    awaitingCount: submitted.length,
    categories: groupBy(expenses, category),
    months: groupBy(expenses, (row) => row.spent_on.slice(0, 7)),
    budgets,
  };
}

export function reportMoney(locale: "id" | "en") {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0,
  });
}

export function financeSummary(
  name: string, report: ReturnType<typeof financialReport>, locale: "id" | "en",
  from: string, to: string,
) {
  const id = locale === "id";
  const money = reportMoney(locale);
  return [
    (id ? "Ringkasan keuangan" : "Financial summary") + " · " + name.replace(/\s+/g, " "),
    (from || to) ? [from || "…", to || "…"].join(" – ") : (id ? "Semua tanggal" : "All dates"),
    (id ? "Pengeluaran tercatat" : "Recorded expenses") + " · " + report.expenses.length + " · " + money.format(report.recorded),
    (id ? "Pelunasan dikonfirmasi" : "Confirmed settlements") + " · " + report.confirmedCount + " · " + money.format(report.confirmed),
    (id ? "Menunggu konfirmasi" : "Awaiting confirmation") + " · " + report.awaitingCount + " · " + money.format(report.awaiting),
  ];
}
