import { it, expect } from "vitest";
import { allocate, balances, limit } from "@/features/finance/model";
it("allocates integer rupiah reproducibly for 1000 weighted vectors", () => {
  for (let n = 1; n <= 1000; n++) {
    const total = n % 2 ? n : limit - n;
    const parts = Array.from({ length: (n % 19) + 1 }, (_, i) => ({
      member_id: String(i),
      input: i % 2 ? limit - i : n,
    }));
    const result = allocate(total, "weighted", parts);
    expect(result.reduce((s, r) => s + r.amount_idr, 0)).toBe(total);
    expect(allocate(total, "weighted", parts.reverse())).toEqual(result);
  }
});
it("breaks ties by member and rejects invalid allocations", () => {
  const p = ["b", "a", "c"].map((member_id) => ({ member_id, input: 1 }));
  expect(allocate(100000, "equal", p)[0]).toMatchObject({
    member_id: "a",
    amount_idr: 33334,
  });
  expect(allocate(3, "exact", p)).toHaveLength(3);
  for (const n of [0, 4, 0.9, limit + 1])
    expect(() => allocate(n, "exact", p)).toThrow();
  expect(() => allocate(3, "weighted", [...p, ...p])).toThrow();
  expect(balances([]).total).toBe(BigInt(0));
});
