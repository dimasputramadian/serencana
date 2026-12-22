import type { Command, Snapshot, Card } from "../boards/model";
import type { Member } from "../workspaces/model";
import { between, ordered } from "../boards/domain/rank";
import { applyItem, type Logistics, type Item } from "../logistics/model";
import type { Expense, Audit, ExpenseCommand } from "../finance/model";
import {
  applyProductivity,
  type Entry,
  type Productivity,
} from "../productivity/model";
import type { ReceiptCommand } from "../finance/receipt-queue";
export type Download = {
  productivity?: Entry[];
  settlements?: import("../finance/settlements").Transfer[];
  id: string;
  name: string;
  archived: boolean;
  revision: number;
  members: Member[];
  enabled: string[];
  boards: Snapshot[];
  items?: Item[];
  expenses?: Expense[];
  audit?: Audit[];
  ledger?: number;
  frozen?: number;
};
export type Mutation =
  | Command
  | Logistics
  | ExpenseCommand
  | Productivity
  | ReceiptCommand;
export function project(original: Download, cmd: Mutation): Download {
  if (original.id !== cmd.workspaceId) throw Error("Workspace changed");
  if (cmd.action === "receipt.add") return original;
  const next = structuredClone(original);
  if (
    cmd.action === "productivity.create" ||
    cmd.action === "productivity.edit" ||
    cmd.action === "productivity.delete"
  ) {
    if (next.enabled.includes(cmd.payload.module_key))
      next.productivity = applyProductivity(next.productivity ?? [], cmd);
    return next;
  }
  if (cmd.action === "expense.create") {
    if (!next.enabled.includes("finance")) return next;
    if (!next.expenses?.some((e) => e.id === cmd.entityId)) {
      const m = next.members.find((x) => x.user_id === cmd.accountId);
      if (!m) throw Error("membership");
      (next.expenses ??= []).unshift({
        ...cmd.payload,
        id: cmd.entityId,
        version: 1,
        created_by: m.id,
        created_revision: 0,
        voided: false,
        pending: true,
      });
    }
    return next;
  }
  if (cmd.action === "expense.edit" || cmd.action === "expense.void")
    throw Error("online only");
  if (
    cmd.action === "logistics.create" ||
    cmd.action === "logistics.edit" ||
    cmd.action === "logistics.delete"
  ) {
    next.items = applyItem(next.items ?? [], cmd);
    return next;
  }
  const { entityId: id, action, payload: p } = cmd as Command;
  const s = next.boards.find((x) => x.board.id === cmd.boardId);
  if (!s) return next;
  const author = next.members.find((m) => m.user_id === cmd.accountId)?.id;
  if (!author) throw Error("membership");
  const card = s.tasks.find((x) => x.id === id);
  if (action === "check.add") {
    (s.checks ??= []).push({
      id,
      task_id: String(p.taskId),
      member_id: p.memberId ? String(p.memberId) : null,
      parent_id: p.parent ? String(p.parent) : null,
      title: String(p.text),
      done: false,
      version: 1,
    });
  } else if (action === "check.toggle") {
    const row = s.checks?.find((x) => x.id === id);
    if (row) {
      row.done = Boolean(p.done);
      row.version++;
    }
  } else if (action === "check.remove") {
    s.checks = s.checks?.filter((x) => x.id !== id);
  } else if (action === "comment.add") {
    (s.comments ??= []).push({
      id,
      task_id: String(p.taskId),
      body: String(p.text),
      mentions: (p.mentions as string[]) ?? [],
      parent_id: p.parent ? String(p.parent) : null,
      author_id: author,
      created_at: new Date().toISOString(),
    });
  } else if (action.startsWith("task.")) {
    const details = {
      title: String(p.name),
      description: String(p.description ?? ""),
      start_date: p.start ? String(p.start) : null,
      due_date: p.due ? String(p.due) : null,
      priority: Number(p.priority),
      labels: (p.labels as string[]) ?? [],
      members: (p.members as string[]) ?? [],
    };
    if (action === "task.create" && !card)
      s.tasks.push({
        id,
        ...details,
        column_id: String(p.columnId),
        version: 1,
        position: "",
        archived_at: null,
      });
    if (card) {
      card.version++;
      if (action === "task.edit") Object.assign(card, details);
      if (action === "task.archive")
        card.archived_at = new Date().toISOString();
      if (action === "task.restore") card.archived_at = null;
      if (action === "task.delete")
        s.tasks = s.tasks.filter((x) => x.id !== id);
    }
    if (action === "task.move" || action === "task.create") {
      const target = s.tasks.find((x) => x.id === id);
      const group = s.tasks.filter(
        (x) => x.column_id === p.columnId && x.id !== id,
      );
      const at = p.before
        ? group.findIndex((x) => x.id === p.before)
        : group.length;
      if (target) {
        target.column_id = String(p.columnId);
        target.position =
          between(group[at - 1]?.position, group[at]?.position) ??
          group[at]?.position ??
          "z".repeat(32);
        s.tasks.sort(ordered<Card>);
      }
    }
    s.board.version++;
  } else throw Error("online only");
  return next;
}
