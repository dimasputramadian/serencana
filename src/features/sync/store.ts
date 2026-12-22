import { getAccountLocalDb } from "@/lib/offline/db";
import { computePayloadHash } from "@/lib/offline/outbox";
import type { OutboxOperation } from "@/lib/offline/types";
import { project, type Download, type Mutation } from "./projection";

export type Local = { confirmed: Download; view: Download; time: number };
export const key = (ws: string) => "download:" + ws;
export const unlockKey = "serencana.device.account";
export function activeAccount() {
  try {
    return localStorage.getItem(unlockKey);
  } catch {
    return null;
  }
}
export function lockDownloads() {
  document.cookie = "serencana_offline_actor=; Max-Age=0; Path=/; SameSite=Lax";
  try {
    window.localStorage.removeItem(unlockKey);
  } catch {
    /* Storage is unavailable. The account cookie is already cleared. */
  }
}
export function database(actor: string) {
  if (actor !== activeAccount()) throw Error("Account changed");
  const db = getAccountLocalDb(actor);
  if (!db) throw Error("Storage unavailable");
  return db;
}
export async function loadLocal(actor: string, ws: string) {
  const row = await database(actor).metadata.get(key(ws));
  return row ? (JSON.parse(row.valueJson) as Local) : null;
}
export function notify() {
  window.dispatchEvent(new Event("serencana-data"));
  if (typeof BroadcastChannel !== "undefined") {
    const ch = new BroadcastChannel("serencana-data");
    ch.postMessage("refresh");
    ch.close();
  }
}
export function locked<T>(actor: string, ws: string, fn: () => Promise<T>) {
  if (!navigator.locks) throw Error("Web Locks unavailable");
  return navigator.locks.request("serencana:" + actor + ":" + ws, fn);
}
export async function pending(actor: string, ws: string) {
  return database(actor)
    .outbox.where("workspaceId")
    .equals(ws)
    .sortBy("createdAt");
}
export function save(actor: string, ws: string, local: Local) {
  return database(actor).metadata.put({
    key: key(ws),
    valueJson: JSON.stringify(local),
    updatedAt: new Date().toISOString(),
  });
}
export async function enqueue(cmd: Mutation, file?: Blob) {
  const {
    accountId: actor,
    workspaceId: ws,
    operationId,
    entityId,
    action,
    baseVersion,
  } = cmd;
  const payloadJson = JSON.stringify(cmd);
  const payloadHash = await computePayloadHash(payloadJson);
  await locked(actor, ws, async () => {
    const db = database(actor);
    await db.transaction("rw", db.metadata, db.outbox, db.blobs, async () => {
      const local = await loadLocal(actor, ws);
      const previous = (await pending(actor, ws)).at(-1);
      if (
        (cmd.action === "productivity.create" ||
          cmd.action === "productivity.edit" ||
          cmd.action === "productivity.delete") &&
        (cmd.payload.module_key !== "notes" ||
          !local?.view.enabled.includes("notes"))
      )
        throw Error("Denied");
      if (
        cmd.action.startsWith("expense.") &&
        (cmd.action !== "expense.create" ||
          !local?.view.enabled.includes("finance"))
      )
        throw Error("Denied");
      if (
        cmd.action.startsWith("logistics.") &&
        !local?.view.enabled.includes("logistics")
      )
        throw Error("Disabled");
      if (
        !local ||
        local.view.archived ||
        !local.view.members.some(
          (m) => m.user_id === actor && m.role !== "viewer",
        )
      )
        throw Error("Denied");
      if ((await db.outbox.get(operationId))?.payloadHash === payloadHash)
        return;
      const stamp = Math.max(
        Date.now(),
        previous ? Date.parse(previous.createdAt) + 1 : 0,
      );
      const op: OutboxOperation = {
        operationId,
        entityId,
        accountId: actor,
        workspaceId: ws,
        baseVersion,
        payloadHash,
        payloadJson,
        entityType: action.split(".")[0]!,
        action:
          action.endsWith(".create") || action.endsWith(".add")
            ? "create"
            : action.endsWith(".delete")
              ? "delete"
              : action.endsWith(".move")
                ? "move"
                : "update",
        dependsOn: previous ? [previous.operationId] : [],
        status: "pending",
        attemptCount: 0,
        lastError: null,
        nextRetryAt: null,
        createdAt: new Date(stamp).toISOString(),
      };
      if (cmd.action === "receipt.add") {
        if (
          !file ||
          file.size <= 0 ||
          file.size > 3145728 ||
          !local.view.expenses?.some(
            (e) =>
              e.id === cmd.payload.expenseId &&
              e.created_by ===
                local.view.members.find((m) => m.user_id === actor)?.id &&
              !e.voided,
          )
        )
          throw Error("Denied");
        const used = (await db.blobs.toArray()).reduce(
          (size, b) => size + b.file.size,
          0,
        );
        if (used + file.size > 25 * 1024 * 1024) throw Error("Queue limit");
        await db.blobs.add({ operationId, workspaceId: ws, file });
      }
      await db.outbox.add(op);
      await save(actor, ws, { ...local, view: project(local.view, cmd) });
    });
  });
  notify();
}
export async function removeDownload(actor: string, ws: string) {
  await locked(actor, ws, async () => {
    if ((await pending(actor, ws)).length) throw Error("Pending changes");
    await database(actor).metadata.delete(key(ws));
  });
  notify();
}
