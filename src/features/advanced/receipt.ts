import { limit } from "@/features/finance/model";

export type ReceiptSuggestion = { amount?: number; title?: string; date?: string };
export const maxReceiptBytes = 2 * 1024 * 1024;
export const maxReceiptText = 12_000;

function wholeRupiah(value: string) {
  const input = value.replace(/\s+/g, "").replace(/^(?:IDR|Rp\.?)/i, "");
  const normalized = /^\d{1,3}(?:\.\d{3})+(?:,00)?$/.test(input)
    ? input.replace(/,00$/, "").replaceAll(".", "")
    : /^\d{1,3}(?:,\d{3})+(?:\.00)?$/.test(input)
      ? input.replace(/\.00$/, "").replaceAll(",", "")
      : /^\d+(?:[,.]00)?$/.test(input) ? input.replace(/[,.]00$/, "") : "";
  const amount = Number(normalized);
  return Number.isSafeInteger(amount) && amount > 0 && amount <= limit ? amount : undefined;
}

function dateSuggestion(text: string) {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const local = text.match(/\b(\d{2})[/-](\d{2})[/-](20\d{2})\b/);
  const parts = iso?.slice(1) ?? (local ? [local[3], local[2], local[1]] : null);
  if (!parts) return undefined;
  const date = parts.join("-");
  const parsed = new Date(date);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : undefined;
}

export function receiptSuggestion(text: string): ReceiptSuggestion {
  const lines = text.slice(0, maxReceiptText).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const totals = lines.flatMap((line) => {
    const raw = line.match(/^(?:grand\s+total|total(?:\s+bayar)?|jumlah\s+bayar|amount\s+due)\s*[:=]?\s+((?:IDR|Rp\.?)?\s*[\d.,]+)$/i)?.[1];
    const amount = raw ? wholeRupiah(raw) : undefined;
    return amount === undefined ? [] : [amount];
  });
  const amounts = new Set(totals);
  const title = lines[0];
  return {
    amount: amounts.size === 1 ? totals[0] : undefined,
    title: title && /\p{L}/u.test(title) && !/^(receipt|struk|invoice|total)\b/i.test(title) ? title.slice(0, 120) : undefined,
    date: dateSuggestion(lines.join("\n")),
  };
}

export function receiptImageMatches(type: string, bytes: Uint8Array) {
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return type === "image/png" && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
}
