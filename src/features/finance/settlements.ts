export type Transfer = {
  id: string;
  sender_id: string;
  recipient_id: string;
  amount_idr: number;
  version: number;
  status: "pending" | "submitted" | "confirmed" | "cancelled" | "rejected";
  updated_at: string;
};
export function netAfter(ledger: Map<string, bigint>, payments: Transfer[]) {
  const result = new Map(ledger);
  for (const p of payments)
    if (p.status === "confirmed") {
      result.set(
        p.sender_id,
        (result.get(p.sender_id) ?? BigInt(0)) + BigInt(p.amount_idr),
      );
      result.set(
        p.recipient_id,
        (result.get(p.recipient_id) ?? BigInt(0)) - BigInt(p.amount_idr),
      );
    }
  return result;
}
export function simplify(net: Map<string, bigint>, history: Transfer[]) {
  const zero = BigInt(0);
  if ([...net.values()].reduce((s, n) => s + n, zero) !== zero)
    throw Error("Unbalanced ledger");
  const free = new Map(net);
  let disputed = false;
  for (const p of history)
    if (p.status === "submitted") {
      const from = (free.get(p.sender_id) ?? zero) + BigInt(p.amount_idr),
        to = (free.get(p.recipient_id) ?? zero) - BigInt(p.amount_idr);
      if (from > zero || to < zero) disputed = true;
      free.set(p.sender_id, from);
      free.set(p.recipient_id, to);
    }
  const suggestions: { from: string; to: string; amount: bigint }[] = [];
  const cmp = (a: [string, bigint], b: [string, bigint]) =>
    a[1] === b[1] ? (a[0] < b[0] ? -1 : 1) : a[1] > b[1] ? -1 : 1;
  if (!disputed) {
    const debt = [...free]
      .filter(([, n]) => n < zero)
      .map(([id, n]): [string, bigint] => [id, -n]);
    const credit = [...free].filter(([, n]) => n > zero);
    while (debt.length && credit.length) {
      const sender = debt.sort(cmp)[0]!,
        recipient = credit.sort(cmp)[0]!;
      const amount = sender[1] < recipient[1] ? sender[1] : recipient[1];
      suggestions.push({ from: sender[0], to: recipient[0], amount });
      sender[1] -= amount;
      recipient[1] -= amount;
      if (sender[1] === zero) debt.shift();
      if (recipient[1] === zero) credit.shift();
    }
  }
  return { disputed, suggestions };
}
