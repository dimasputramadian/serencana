"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { financialReport, financeSummary, reportMoney, type ReportInput } from "./report";

export function ReportView({ data, locale }: { data: ReportInput; locale: "id" | "en" }) {
  const t = (id: string, en: string) => locale === "id" ? id : en;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const valid = !from || !to || from <= to;
  const report = financialReport(data, from, to);
  const summary = financeSummary(data.name, report, locale, from, to);
  const money = reportMoney(locale);
  const groups = [
    [t("Per kategori", "By category"), report.categories],
    [t("Per bulan", "By month"), report.months],
  ] as const;
  async function download() {
    try {
      const { reportPdf } = await import("./pdf");
      const lines = [
        ...summary, "", t("Pengeluaran", "Expenses"),
        ...report.expenses.map((row) => [row.spent_on, row.title, row.category, money.format(row.amount_idr)].join(" · ")),
        ...groups.flatMap(([label, rows]) => ["", label, ...rows.map((row) => row.label + " · " + money.format(row.amount))]),
        "", t("Anggaran sepanjang waktu (rencana / aktual / sisa)", "Lifetime budget (planned / actual / remaining)"),
        ...report.budgets.map((row) => [row.label, ...[row.planned, row.actual, row.remaining].map((amount) => money.format(amount))].join(" · ")),
      ];
      const url = URL.createObjectURL(new Blob([reportPdf(lines)], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "serencana-" + (locale === "id" ? "laporan" : "report") + ".pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(t("Unduhan PDF dimulai.", "PDF download started."));
    } catch {
      setStatus(t("PDF gagal dibuat.", "Could not create PDF."));
    }
  }
  return <section className="grid gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6">
    <h2 className="text-xl font-semibold">{t("Laporan keuangan", "Financial reports")}</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>{t("Dari tanggal", "From date")}<Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>{t("Sampai tanggal", "To date")}<Input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
    </div>
    {!valid ? <p role="alert">{t("Periksa urutan tanggal.", "Check the date range.")}</p> : <>
      <ul className="grid gap-2">{summary.slice(2).map((line) => <li key={line}>{line}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void download()}>{t("Unduh PDF", "Download PDF")}</Button>
        <Button type="button" variant="secondary" onClick={async () => {
          try {
            await navigator.clipboard.writeText(summary.join("\n"));
            setStatus(t("Ringkasan disalin.", "Summary copied."));
          } catch {
            setStatus(t("Salin teks pada pratinjau.", "Copy the preview text."));
          }
        }}>{t("Salin untuk WhatsApp", "Copy for WhatsApp")}</Button>
      </div>
      <details><summary className="cursor-pointer text-primary">{t("Pratinjau pesan", "Message preview")}</summary>
        <pre className="mt-2 whitespace-pre-wrap break-words font-sans">{summary.join("\n")}</pre>
      </details>
      {!report.expenses.length && <p className="text-secondary-foreground">{t("Tidak ada pengeluaran dalam periode ini.", "No expenses in this period.")}</p>}
      {groups.map(([heading, rows]) => rows.length > 0 && <section key={heading} className="grid gap-2">
        <h3 className="font-semibold">{heading}</h3>
        <dl className="grid gap-1">{rows.map((row) => <div key={row.label} className="flex flex-wrap justify-between gap-2">
          <dt>{row.label}</dt><dd className="font-mono tabular-nums">{money.format(row.amount)}</dd>
        </div>)}</dl>
      </section>)}
      {report.budgets.length > 0 && <section className="grid gap-2">
        <h3 className="font-semibold">{t("Anggaran sepanjang waktu", "Lifetime budget")}</h3>
        {report.budgets.map((row) => <dl key={row.id} className="grid gap-1 border-t border-border pt-2">
          <div className="font-medium"><dt className="sr-only">{t("Cakupan", "Scope")}</dt><dd>{row.label}</dd></div>
          {([
            [t("Rencana", "Planned"), row.planned], [t("Aktual", "Actual"), row.actual], [t("Sisa", "Remaining"), row.remaining],
          ] as const).map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2">
            <dt>{label}</dt><dd className="font-mono tabular-nums">{money.format(value)}</dd>
          </div>)}
        </dl>)}
      </section>}
    </>}
    <p role="status" className="text-sm text-secondary-foreground">{status}</p>
  </section>;
}
