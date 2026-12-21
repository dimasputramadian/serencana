import type { Command } from "../boards/model";
export const states = ["pending", "in_progress", "ready"] as const;
export type Details = {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  notes: string;
  status: (typeof states)[number];
  estimated_idr: number | null;
  deadline: string | null;
  pic_id: string | null;
  task_id: string | null;
};
export type Item = Details & {
  id: string;
  workspace_id: string;
  version: number;
};
export type Logistics = Omit<Command, "action" | "payload"> & {
  action: "logistics.create" | "logistics.edit" | "logistics.delete";
  payload: Details;
};
export function applyItem(items: Item[], cmd: Logistics) {
  const remaining = items.filter((i) => i.id !== cmd.entityId);
  if (cmd.action === "logistics.delete") return remaining;
  return [
    ...remaining,
    {
      ...cmd.payload,
      id: cmd.entityId,
      workspace_id: cmd.workspaceId,
      version: cmd.baseVersion + 1,
    },
  ];
}
export function summary(items: Item[]) {
  const count = items.filter((x) => x.status === "ready").length;
  return {
    count,
    percent: items.length ? Math.round((100 * count) / items.length) : 0,
    total: items.reduce((n, i) => n + BigInt(i.estimated_idr ?? 0), BigInt(0)),
  };
}
