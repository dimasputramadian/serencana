import type { Command } from "../boards/model";
export type Share = { member_id: string; input: number; amount_idr: number };
export type Draft = {
  title: string;
  category: string;
  amount_idr: number;
  payer_id: string;
  mode: "equal" | "selected" | "exact" | "weighted";
  spent_on: string;
  task_id: string | null;
  logistics_item_id: string | null;
  shares: Share[];
};
export type Expense = Draft & {
  id: string;
  created_by: string;
  version: number;
  created_revision: number;
  voided: boolean;
  pending?: boolean;
};
export type ExpenseCommand = Omit<Command, "action" | "payload"> & {
  action: "expense.create" | "expense.edit" | "expense.void";
  payload: Draft;
};
export type Audit = {
  actor: string;
  action: string;
  id: string;
  at: string;
  revision: number;
};
export const limit = 1000000000000;
export function allocate(
  total: number,
  mode: Draft["mode"],
  entries: Omit<Share, "amount_idr">[],
): Share[] {
  const valid = (x: number) => Number.isSafeInteger(x) && x <= limit;
  if (
    !valid(total) ||
    total < 1 ||
    !entries.length ||
    new Set(entries.map((e) => e.member_id)).size !== entries.length
  )
    throw Error("invalid");
  const weights = entries.map(({ member_id, input }) => {
    if (
      !member_id ||
      !valid(input) ||
      input < (mode === "exact" ? 0 : 1) ||
      (["equal", "selected"].includes(mode) && input !== 1)
    )
      throw Error("invalid");
    return { member_id, input };
  });
  const sum = weights.reduce((n, w) => n + BigInt(w.input), BigInt(0));
  if (mode === "exact" && sum !== BigInt(total)) throw Error("invalid");
  const parts = weights.map((w) => {
    const product = BigInt(total) * BigInt(w.input);
    return { ...w, amount_idr: Number(product / sum), rest: product % sum };
  });
  let left = total - parts.reduce((n, p) => n + p.amount_idr, 0);
  parts.sort((a, b) =>
    a.rest === b.rest
      ? a.member_id < b.member_id
        ? -1
        : 1
      : a.rest > b.rest
        ? -1
        : 1,
  );
  return parts.map(({ member_id, input, amount_idr }) => ({
    member_id,
    input,
    amount_idr: amount_idr + (left-- > 0 ? 1 : 0),
  }));
}
import { netAfter, type Transfer } from "./settlements";
export function balances(expenses: Expense[], payments: Transfer[] = []) {
  const amounts = new Map<string, bigint>();
  const add = (id: string, n: bigint) =>
    amounts.set(id, (amounts.get(id) ?? BigInt(0)) + n);
  let total = BigInt(0);
  for (const e of expenses) {
    if (e.voided) continue;
    total += BigInt(e.amount_idr);
    add(e.payer_id, BigInt(e.amount_idr));
    for (const s of e.shares) add(s.member_id, -BigInt(s.amount_idr));
  }
  return { total, amounts: netAfter(amounts, payments) };
}
export const rp = (amount: number | bigint) =>
  "Rp " + amount.toLocaleString("id-ID");
