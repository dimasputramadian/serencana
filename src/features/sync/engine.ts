import { replayReceipt } from "../finance/receipt-queue";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePayloadHash } from "@/lib/offline/outbox";
import {
  activeAccount,
  database,
  key,
  loadLocal,
  locked,
  notify,
  pending,
  save,
} from "./store";
import { project, type Download, type Mutation } from "./projection";

export type Status =
  | "offline"
  | "pending"
  | "syncing"
  | "synced"
  | "conflict"
  | "failed"
  | "rejected"
  | "auth"
  | "ready";
export async function sync(
  client: SupabaseClient,
  actor: string,
  ws: string,
  options: { download?: boolean; manual?: boolean; discard?: string } = {},
): Promise<Status> {
  if (!navigator.onLine) return "offline";
  return locked<Status>(actor, ws, async () => {
    const db = database(actor);
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error) return "failed";
    if (user?.id !== actor) return "auth";
    const local = await loadLocal(actor, ws);
    const queue = await pending(actor, ws);
    const revoked = async () => {
      await db.transaction("rw", db.metadata, db.outbox, db.blobs, async () => {
        await db.metadata.delete(key(ws));
        await db.blobs.where("workspaceId").equals(ws).delete();
        await db.outbox.where("workspaceId").equals(ws).modify({
          status: "rejected",
          lastError: "revoked",
          payloadJson: "{}",
          payloadHash: "",
        });
      });
      notify();
      return "rejected" as const;
    };
    const pull = async () => {
      const result = await client.rpc("workspace_download", { ws });
      if (result.error) throw Error("Fetch failed");
      return result.data as Download | null;
    };
    if (!local && !options.download && !queue.length) return "ready";
    let remote = await pull();
    // A new grant must not replay edits from a revoked membership.
    if (remote && queue.some((op) => op.lastError === "revoked")) {
      await db.outbox.bulkDelete(
        queue
          .filter((op) => op.lastError === "revoked")
          .map((op) => op.operationId),
      );
      for (let i = queue.length - 1; i >= 0; i--)
        if (queue[i]?.lastError === "revoked") queue.splice(i, 1);
    }
    if (!remote) return revoked();
    if (options.discard && options.discard === queue[0]?.operationId) {
      await db.transaction("rw", db.outbox, db.blobs, async () => {
        await db.outbox.delete(options.discard!);
        await db.blobs.delete(options.discard!);
      });
      queue.shift();
    }
    let status: Status = "synced";
    while (queue.length) {
      const op = queue[0]!;
      if (op.status === "rejected" || op.status === "conflict") {
        status = op.status;
        break;
      }
      if (
        !options.manual &&
        op.nextRetryAt &&
        Date.parse(op.nextRetryAt) > Date.now()
      ) {
        status = "failed";
        break;
      }
      const cmd: Mutation = JSON.parse(op.payloadJson);
      if (
        activeAccount() !== actor ||
        cmd.accountId !== actor ||
        cmd.workspaceId !== ws ||
        cmd.operationId !== op.operationId ||
        (await computePayloadHash(op.payloadJson)) !== op.payloadHash
      )
        return "auth";
      const result =
        cmd.action === "receipt.add"
          ? await replayReceipt(
              client,
              cmd,
              (await db.blobs.get(op.operationId))?.file,
            )
          : await client.rpc(
              cmd.action.startsWith("productivity.")
                ? "productivity_write"
                : cmd.action === "expense.create"
                  ? "record_expense_with_splits"
                  : cmd.action.startsWith("logistics.")
                    ? "logistics_write"
                    : "board_write",
              { cmd },
            );
      if (result.error) {
        const code = result.error.code;
        status =
          code === "40001"
            ? "conflict"
            : /^(22|23|42)/.test(code)
              ? "rejected"
              : "failed";
        const delay = Math.min(
          120000,
          2000 * 2 ** Math.min(op.attemptCount, 6),
        );
        await db.outbox.update(op.operationId, {
          status,
          lastError: code,
          attemptCount: op.attemptCount + 1,
          nextRetryAt:
            status === "failed"
              ? new Date(
                  Date.now() + delay + Math.random() * 1000,
                ).toISOString()
              : null,
        });
        remote = await pull();
        if (!remote) return revoked();
        break;
      }
      // Keep the same key until the committed state is readable, including after a lost response.
      remote = await pull();
      if (!remote) return revoked();
      queue.shift();
      await db.transaction("rw", db.metadata, db.outbox, db.blobs, async () => {
        await db.outbox.delete(op.operationId);
        await db.blobs.delete(op.operationId);
        await save(actor, ws, {
          confirmed: remote!,
          view: queue.reduce(
            (v, x) => project(v, JSON.parse(x.payloadJson)),
            remote!,
          ),
          time: Date.now(),
        });
      });
    }
    await save(actor, ws, {
      confirmed: remote,
      view: queue.reduce(
        (v, x) => project(v, JSON.parse(x.payloadJson)),
        remote,
      ),
      time: Date.now(),
    });
    notify();
    return status;
  });
}
