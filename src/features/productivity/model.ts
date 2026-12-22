import type { Command } from "../boards/model";
import type { Download } from "../sync/projection";

export type Mode = "notes" | "calendar" | "budget";
export type Details = {
  module_key: Mode;
  title: string;
  body: string;
  event_on: string | null;
  amount_idr: number | null;
  category: string | null;
  pinned: boolean;
};
export type Entry = Details & { id: string; version: number };
export type Productivity = Omit<Command, "action" | "payload"> & {
  action: "productivity.create" | "productivity.edit" | "productivity.delete";
  payload: Details;
};

export function applyProductivity(
  rows: Entry[],
  command: Productivity,
): Entry[] {
  const rest = rows.filter((row) => row.id !== command.entityId);
  if (command.action === "productivity.delete") return rest;
  return [
    {
      ...command.payload,
      id: command.entityId,
      version: command.baseVersion + 1,
    },
    ...rest,
  ];
}

export function budgetTotals(data: Download, category: string | null) {
  const matches = (candidate: string) =>
    category === null ||
    candidate.trim().toLowerCase() === category.trim().toLowerCase();
  const total = (values: number[]) =>
    values.reduce((sum, value) => sum + BigInt(value), BigInt(0));
  return {
    actual: total(
      (data.expenses ?? [])
        .filter((e) => !e.voided && !e.pending && matches(e.category))
        .map((e) => e.amount_idr),
    ),
    estimated: total(
      (data.items ?? [])
        .filter((i) => matches(i.category))
        .map((i) => i.estimated_idr ?? 0),
    ),
  };
}
