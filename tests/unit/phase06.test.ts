import "fake-indexeddb/auto";
import { it, expect, vi } from "vitest";
import {
  enqueue,
  save,
  loadLocal,
  pending,
  unlockKey,
} from "@/features/sync/store";
import { sync } from "@/features/sync/engine";
import type { Download, Mutation } from "@/features/sync/projection";
import type { SupabaseClient } from "@supabase/supabase-js";
it("keeps edits durable, retries with the same key, blocks conflicts and closes access after revocation", async () => {
  const actor = crypto.randomUUID(),
    ws = crypto.randomUUID(),
    boardId = crypto.randomUUID();
  vi.stubGlobal("navigator", {
    onLine: true,
    locks: { request: (_: string, fn: () => void) => fn() },
  });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { indexedDB }));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (key === unlockKey ? actor : null),
  });
  try {
    const data = {
      id: ws,
      name: "test",
      revision: 1,
      archived: false,
      enabled: ["board"],
      members: [{ id: actor, user_id: actor, full_name: "A", role: "owner" }],
      boards: [
        {
          board: { id: boardId, version: 1, workspace_id: ws, name: "B" },
          tasks: [],
          labels: [],
          columns: [],
        },
      ],
    } as Download;
    await save(actor, ws, { confirmed: data, view: data, time: 1 });
    const cmd: Mutation = {
      workspaceId: ws,
      accountId: actor,
      action: "task.create",
      boardId,
      baseVersion: 1,
      operationId: crypto.randomUUID(),
      entityId: crypto.randomUUID(),
      payload: { name: "Draft", priority: 1, columnId: crypto.randomUUID() },
    };
    await enqueue(cmd);
    await enqueue(cmd);
    expect(await pending(actor, ws)).toHaveLength(1);
    expect((await loadLocal(actor, ws))?.view.boards[0]?.tasks[0]?.title).toBe(
      "Draft",
    );
    await expect(loadLocal(crypto.randomUUID(), ws)).rejects.toThrow();
    let code = "503",
      allowed = true;
    const calls: string[] = [];
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: actor } } }) },
      rpc: async (name: string, args: { cmd: Mutation }) => {
        if (name === "workspace_download")
          return { data: allowed ? data : null };
        calls.push(args.cmd.operationId);
        return { error: { code } };
      },
    } as unknown as SupabaseClient;
    expect(await sync(client, actor, ws)).toBe("failed");
    code = "40001";
    expect(await sync(client, actor, ws, { manual: true })).toBe("conflict");
    expect(calls).toEqual([cmd.operationId, cmd.operationId]);
    allowed = false;
    expect(await sync(client, actor, ws)).toBe("rejected");
    expect(await loadLocal(actor, ws)).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
