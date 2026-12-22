import { expect, it } from "vitest";
import {
  applyProductivity,
  budgetTotals,
  type Productivity,
} from "@/features/productivity/model";
import type { Download } from "@/features/sync/projection";
it("preserves exact category totals, excluding voided and provisional expenses", () => {
  const data = {
    expenses: [
      { category: "Gear", amount_idr: 15 },
      { category: "gear", amount_idr: 5 },
      { category: "Food", amount_idr: 3 },
      { category: "Gear", amount_idr: 10, voided: true },
      { category: "Gear", amount_idr: 10, pending: true },
    ],
    items: [{ category: "Gear", estimated_idr: 30 }],
  } as Download;
  expect(budgetTotals(data, "Gear")).toEqual({
    actual: BigInt(20),
    estimated: BigInt(30),
  });
  expect(budgetTotals(data, null).actual).toBe(BigInt(23));
});
it("projects note versions and soft deletion", () => {
  const command = {
    action: "productivity.create",
    entityId: "n",
    baseVersion: 0,
    payload: {
      title: "Trip",
      body: "",
      pinned: false,
      module_key: "notes",
      event_on: null,
      amount_idr: null,
      category: null,
    },
  } as Productivity;
  const created = applyProductivity([], command);
  expect(created[0]?.version).toBe(1);
  expect(
    applyProductivity(created, {
      ...command,
      action: "productivity.delete",
      baseVersion: 1,
    }),
  ).toEqual([]);
});
