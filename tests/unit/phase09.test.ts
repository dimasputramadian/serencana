import { it, expect } from "vitest";
import {
  simplify,
  netAfter,
  type Transfer,
} from "@/features/finance/settlements";
it("greedily matches with stable ties and reserves without confirming", () => {
  const ledger = new Map([
    ["a", BigInt(-9)],
    ["b", BigInt(-9)],
    ["d", BigInt(8)],
    ["c", BigInt(10)],
  ]);
  const transfer: Transfer = {
    id: "1",
    version: 1,
    sender_id: "a",
    recipient_id: "c",
    amount_idr: 5,
    status: "submitted",
    updated_at: "",
  };
  const start = simplify(ledger, []);
  expect(start.suggestions[0]).toEqual({
    from: "a",
    to: "c",
    amount: BigInt(9),
  });
  expect(simplify(new Map([...ledger].reverse()), [])).toEqual(start);
  expect(netAfter(ledger, [transfer])).toEqual(ledger);
  expect(simplify(ledger, [transfer])).toEqual(
    simplify(netAfter(ledger, [{ ...transfer, status: "confirmed" }]), []),
  );
  expect(simplify(ledger, [{ ...transfer, amount_idr: 10 }]).disputed).toBe(
    true,
  );
  expect(() => simplify(new Map([["a", BigInt(1)]]), [])).toThrow();
});
