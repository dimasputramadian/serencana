"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useOnline } from "../workspaces/forms";
import { createSyncQueue } from "./queue";
import { sync, type Status } from "./engine";
import {
  loadLocal,
  pending,
  removeDownload,
  enqueue,
  unlockKey,
  type Local,
} from "./store";
import type { OutboxOperation } from "@/lib/offline/types";
import type { Mutation } from "./projection";

const SyncContext = createContext<{
  local: Local | null;
  queue: (cmd: Mutation, file?: Blob) => Promise<void>;
  blocked: boolean;
} | null>(null);
export const useWorkspaceSync = () => useContext(SyncContext);
const labels = {
  ready: ["Online", "Online"],
  offline: ["Luring", "Offline"],
  pending: ["Menunggu", "Pending"],
  syncing: ["Menyinkronkan…", "Syncing…"],
  synced: ["Tersinkron", "Synced"],
  failed: ["Sinkronisasi gagal", "Sync failed"],
  rejected: ["Ditolak", "Rejected"],
  conflict: ["Konflik", "Conflict"],
  auth: ["Masuk kembali", "Sign in again"],
};
export function WorkspaceSync({
  actor,
  ws,
  children,
}: {
  actor: string;
  ws: string;
  children: ReactNode;
}) {
  const router = useRouter(),
    online = useOnline(),
    id = useI18n().locale === "id";
  const [local, setLocal] = useState<Local | null>(null);
  const [rows, setRows] = useState<OutboxOperation[]>([]);
  const [status, setStatus] = useState<Status>("ready");
  const [present, setPresent] = useState<number | null>(null);
  const [denied, setDenied] = useState(false);
  const [schedule] = useState(createSyncQueue);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    const [current, ops] = await Promise.all([
      loadLocal(actor, ws),
      pending(actor, ws),
    ]);
    setLocal(current);
    setRows(ops);
  }, [actor, ws]);
  const run = useCallback(
    (options: Parameters<typeof sync>[3] = {}) =>
      schedule(
        async () => {
          const client = createSupabaseBrowserClient();
          if (!client || !mounted.current) return;
          try {
            if (options.manual || options.download) setStatus("syncing");
            const result = await sync(client, actor, ws, options);
            if (!mounted.current) return;
            setStatus(result);
            if (result === "auth") return;
            if (result === "rejected" && !(await loadLocal(actor, ws))) {
              setDenied(true);
              router.replace("/dashboard");
              return;
            }
            await refresh();
            if (options.manual || result === "synced" || result === "ready")
              router.refresh();
          } catch {
            setStatus("failed");
          }
        },
        !options.manual && !options.download && !options.discard,
      ),
    [actor, ws, refresh, router, schedule],
  );
  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    let active = true;
    mounted.current = true;
    const channel = client.channel("workspace:" + ws, {
      config: { private: true, presence: { key: actor } },
    });
    const update = () => {
      if (active) void refresh().catch(() => setStatus("failed"));
    };
    const pull = async () => {
      if (!active || !navigator.onLine) return;
      const { data, error } = await client.rpc("is_workspace_member", {
        ws_id: ws,
      });
      if (!active) return;
      if (error) {
        setStatus("failed");
        return;
      }
      if (!data) {
        setDenied(true);
        await client.removeChannel(channel);
        await run();
        router.replace("/dashboard");
        return;
      }
      await run();
    };
    const changed = () => {
      if (active) void pull();
    };
    const start = async () => {
      const { data, error } = await client.auth.getUser();
      if (error) {
        setStatus("failed");
        return;
      }
      if (!active) return;
      if (data.user?.id !== actor) {
        setDenied(true);
        return;
      }
      try {
        localStorage.setItem(unlockKey, actor);
        update();
      } catch {
        setStatus("failed");
      }
      void pull();
      // Resolve the current session before joining a private channel. Keep
      // automatic token refresh under the Supabase client's control.
      await client.realtime.setAuth();
      if (!active) return;
      channel
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "workspace_changes",
            filter: "workspace_id=eq." + ws,
          },
          changed,
        )
        .on("presence", { event: "sync" }, () =>
          setPresent(Object.keys(channel.presenceState()).length),
        )
        .subscribe((state) => {
          if (!active) return;
          if (state === "SUBSCRIBED") {
            void channel.track({ online: true });
            changed();
          } else setPresent(null);
        });
    };
    void start().catch(() => setStatus("failed"));
    const bus =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("serencana-data")
        : null;
    if (bus) bus.onmessage = update;
    // Only fetch full snapshots on a change. The slower timer also retries
    // pending writes and rechecks access when a subscription misses events.
    let revision: number | undefined;
    let checking = false;
    const checkRevision = async () => {
      if (checking || !navigator.onLine || document.hidden) return;
      checking = true;
      try {
        const { data, error } = await client
          .from("workspace_changes")
          .select("revision")
          .eq("workspace_id", ws)
          .maybeSingle();
        if (!active || error) return;
        const current = Number(data?.revision ?? 0);
        if (revision !== undefined && current !== revision) changed();
        revision = current;
      } finally {
        checking = false;
      }
    };
    void checkRevision();
    const watch = setInterval(checkRevision, 10000);
    const timer = setInterval(pull, 30000);
    const account = (e: StorageEvent) => {
      if (e.key === unlockKey && e.newValue !== actor) {
        setDenied(true);
        router.refresh();
      }
    };
    window.addEventListener("storage", account);
    window.addEventListener("serencana-data", update);
    window.addEventListener("online", pull);
    window.addEventListener("focus", pull);
    return () => {
      active = false;
      mounted.current = false;
      clearInterval(watch);
      clearInterval(timer);
      bus?.close();
      void client.removeChannel(channel);
      window.removeEventListener("storage", account);
      window.removeEventListener("serencana-data", update);
      window.removeEventListener("online", pull);
      window.removeEventListener("focus", pull);
    };
  }, [actor, ws, router, refresh, run]);
  async function queue(cmd: Mutation, file?: Blob) {
    await enqueue(cmd, file);
    setStatus("pending");
    await refresh();
    if (navigator.onLine) void run({ manual: true });
  }
  const first = rows[0];
  const blocked = first?.status === "conflict" || first?.status === "rejected";
  const shown = !online
    ? "offline"
    : blocked
      ? first.status
      : rows.length && status !== "failed" && status !== "syncing"
        ? "pending"
        : status;
  if (denied)
    return (
      <p role="alert">
        {id ? "Akses berakhir. Masuk kembali." : "Access ended. Sign in again."}
      </p>
    );
  return (
    <SyncContext.Provider value={{ local, queue, blocked }}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span role="status">
          {labels[shown][id ? 0 : 1]} {rows.length > 0 && " · " + rows.length}
        </span>
        {online && present !== null && (
          <span className="text-success">● {present} online</span>
        )}
        {local ? (
          <>
            <Button
              variant="secondary"
              disabled={!online || status === "syncing"}
              onClick={() => run({ manual: true })}
            >
              {id ? "Sinkronkan" : "Sync now"}
            </Button>
            <Button
              variant="ghost"
              disabled={!!rows.length}
              onClick={() =>
                removeDownload(actor, ws)
                  .then(() => setStatus("ready"))
                  .catch(() => setStatus("failed"))
              }
            >
              {id ? "Hapus unduhan" : "Remove download"}
            </Button>
            <time>{new Date(local.time).toLocaleString(id ? "id" : "en")}</time>
          </>
        ) : (
          <Button
            variant="secondary"
            disabled={!online}
            onClick={() => run({ download: true })}
          >
            {id ? "Unduh ruang" : "Download workspace"}
          </Button>
        )}
      </div>
      {first && (
        <details open={blocked}>
          <summary>
            {id ? "Perubahan lokal" : "Local edits"} ({rows.length})
          </summary>
          {rows.map((r) => (
            <p key={r.operationId}>
              {r.entityType} · {r.createdAt} · {r.attemptCount} {r.lastError}
            </p>
          ))}
          {blocked && (
            <Conflict
              local={local}
              op={first}
              discard={() => run({ discard: first.operationId, manual: true })}
            />
          )}
        </details>
      )}
      {children}
    </SyncContext.Provider>
  );
}
function Conflict({
  local,
  op,
  discard,
}: {
  local: Local | null;
  op: OutboxOperation;
  discard: () => void;
}) {
  const id = useI18n().locale === "id";
  const cmd: Mutation = JSON.parse(op.payloadJson);
  const board = local?.confirmed.boards.find((b) => b.board.id === cmd.boardId);
  const server = cmd.action?.startsWith("logistics.")
    ? local?.confirmed.items?.find((i) => i.id === op.entityId)
    : (board?.tasks.find((t) => t.id === op.entityId) ??
      board?.checks?.find((t) => t.id === op.entityId));
  return (
    <section className="grid min-w-0 gap-3 rounded border border-warning p-3">
      <h3>
        {id
          ? "Salin draf sebelum memilih versi server, lalu terapkan ulang jika perlu."
          : "Copy your draft before accepting the server version, then reapply if needed."}
      </h3>
      <pre className="whitespace-pre-wrap">
        {JSON.stringify(cmd.payload, null, 2)}
      </pre>
      <strong>Server</strong>
      <pre className="whitespace-pre-wrap">
        {JSON.stringify(server ?? null, null, 2)}
      </pre>
      <Button
        variant="secondary"
        onClick={() => {
          if (
            confirm(
              id ? "Buang perubahan lokal ini?" : "Discard this local change?",
            )
          )
            discard();
        }}
      >
        {id ? "Gunakan versi server" : "Use server version"}
      </Button>
    </section>
  );
}
