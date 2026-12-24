import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { financialReport, financeSummary } from "@/features/advanced/report";
import { reportPdf } from "@/features/advanced/pdf";
import { receiptImageMatches, receiptSuggestion } from "@/features/advanced/receipt";
import ReceiptReview from "@/features/advanced/receipt-review";

const expense = {
  title: "Camp (Tent)", category: "Gear", amount_idr: 100_001, spent_on: "2026-10-01", voided: false,
};

it("reconciles filtered spending and lifetime category budgets with exact IDR totals", () => {
  const report = financialReport({
    name: "Trip",
    expenses: [
      expense, { ...expense, spent_on: "2026-11-01", amount_idr: 3 },
      { ...expense, pending: true }, { ...expense, voided: true },
    ],
    settlements: [{ status: "confirmed", updated_at: "2026-10-02T15:00:00Z", amount_idr: 50_001 }],
    productivity: [{ id: "budget", module_key: "budget", title: "Budget", amount_idr: 100_003, category: "gear" }],
  }, "2026-10-01", "2026-10-31");
  expect(report.recorded).toBe(BigInt(100_001));
  expect(report.confirmed).toBe(BigInt(50_001));
  expect(report.categories).toEqual([{ label: "gear", amount: BigInt(100_001) }]);
  expect(report.months).toEqual([{ label: "2026-10", amount: BigInt(100_001) }]);
  expect(report.budgets[0]).toMatchObject({ planned: BigInt(100_003), actual: BigInt(100_004), remaining: BigInt(-1) });
  expect(financeSummary("Trip", report, "en", "", "").join("\n")).toContain("Confirmed settlements · 1");
  expect(financeSummary("Trip", report, "id", "", "").join("\n")).toContain("Pengeluaran tercatat · 1");
});

it("creates a paginated PDF with escaped text and byte-correct object offsets", () => {
  const parsed = new TextDecoder().decode(reportPdf(Array.from({ length: 50 }, () => "Kafé (receipt)")));
  expect(parsed).toContain("%PDF-1.4");
  expect(parsed).toContain("/Count 2");
  expect(parsed).toContain("Kaf\\351 \\(receipt\\)");
  const xref = Number(parsed.match(/startxref\n(\d+)/)?.[1]);
  expect(parsed.slice(xref)).toMatch(/^xref/);
  const offsets = parsed.slice(xref).split("\n").filter((line) => line.endsWith(" n "));
  expect(offsets).toHaveLength(7);
  offsets.forEach((line, index) => expect(parsed.slice(Number(line.slice(0, 10)))).toMatch(new RegExp("^" + (index + 1) + " 0 obj")));
});

it("requires explicit OCR review and declines ambiguous, fractional or malformed suggestions", () => {
  expect(receiptSuggestion("Toko Kamera\n31/02/2026\nSubtotal 95.000\nTotal bayar Rp 100.001,00"))
    .toEqual({ title: "Toko Kamera", date: undefined, amount: 100001 });
  expect(receiptSuggestion("TOTAL 1.234,50\nTOTAL 2.000\nTOTAL 3.000").amount).toBeUndefined();
  expect(receiptImageMatches("image/png", new Uint8Array([137, 80, 78, 71]))).toBe(false);
  const apply = vi.fn();
  render(<ReceiptReview ws="demo" id={false} allowProvider={false} apply={apply} />);
  fireEvent.click(screen.getByText("Scan receipt"));
  fireEvent.change(screen.getByLabelText("Receipt text"), { target: { value: "Shop\n2026-10-01\nTOTAL 100.001" } });
  fireEvent.click(screen.getByRole("button", { name: "Review suggestions" }));
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Use in draft" }));
  expect(apply).toHaveBeenCalledWith({ title: "Shop", date: "2026-10-01", amount: 100001 });
});
