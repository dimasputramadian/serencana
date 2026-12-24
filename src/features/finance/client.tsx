"use client";
import { ReceiptInput } from "./receipt-input";
import { lazy, Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useI18n } from "@/lib/i18n/context";
import { useOnline } from "../workspaces/forms";
import { useWorkspaceSync } from "../sync/provider";
import type { Download } from "../sync/projection";
import { Expenses } from "./dashboard";
import { Settlements } from "./transfers";
import { button } from "./form";
const ReceiptReview = lazy(() => import("../advanced/receipt-review"));

export function Finance({
  initial,
  actor,
  scanReceipt = false,
  allowProvider = false,
}: {
  initial: Download;
  actor: string;
  scanReceipt?: boolean;
  allowProvider?: boolean;
}) {
  const sync = useWorkspaceSync(),
    online = useOnline(),
    id = useI18n().locale === "id",
    router = useRouter();
  const data = sync?.local?.view ?? initial;
  return (
    <Expenses
      actor={actor}
      data={data}
      id={id}
      online={online}
      receiptReview={scanReceipt && !sync?.blocked ? (apply) => (
        <Suspense fallback={<p role="status">{id ? "Memuat pemindai…" : "Loading scanner…"}</p>}>
          <ReceiptReview ws={data.id} id={id} allowProvider={online && allowProvider} apply={apply} />
        </Suspense>
      ) : undefined}
      blocked={!!sync?.blocked || (!online && !sync?.local)}
      offlineReceipt={
        sync?.local
          ? (expense) => (
              <ReceiptInput
                id={id}
                actor={actor}
                ws={data.id}
                expense={expense.id}
                send={sync.queue}
              />
            )
          : undefined
      }
      receipts={(e, own) => (
        <PrivateFiles
          bucket="expense-receipts"
          folder={data.id + "/" + e.id}
          upload={own}
          id={id}
        />
      )}
      send={async (cmd) => {
        if (sync?.local && cmd.action === "expense.create")
          return sync.queue(cmd);
        if (!navigator.onLine) throw Error();
        const client = createSupabaseBrowserClient();
        if (!client) throw Error();
        const { error } = await client.rpc("record_expense_with_splits", {
          cmd,
        });
        if (error) throw Error(error.code);
        router.refresh();
      }}
    >
      {online && !sync?.blocked ? (
        <Settlements
          key={actor + data.id + data.ledger}
          data={data}
          actor={actor}
          id={id}
          proof={(s, canWrite) => (
            <PrivateFiles
              id={id}
              folder={data.id + "/" + s.id}
              upload={canWrite}
              bucket="proof"
            />
          )}
        />
      ) : (
        <p>
          {id
            ? "Pelunasan memerlukan koneksi dan sinkronisasi."
            : "Settlement requires connectivity and synchronization."}
        </p>
      )}
    </Expenses>
  );
}
export function PrivateFiles({
  bucket,
  folder,
  upload,
  id,
}: {
  bucket: string;
  folder: string;
  upload: boolean;
  id: boolean;
}) {
  const [files, setFiles] = useState<string[] | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  const label =
    bucket === "expense-receipts"
      ? id
        ? "Nota"
        : "Receipts"
      : id
        ? "Bukti pembayaran"
        : "Payment proof";
  async function handle(file?: File, name?: string) {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    const store = client.storage.from("workspace-files");
    const [ws, eid] = folder.split("/");
    const receipt = bucket === "expense-receipts";
    const prefix = ws + (receipt ? "/expense/" : "/settlement/") + eid;
    if (!store || !navigator.onLine || busy) return;
    setError(false);
    setBusy(true);
    try {
      if (name) {
        const r = await store.createSignedUrl(prefix + "/" + name, 60, {
          download: true,
        });
        if (r.error) throw r.error;
        const link = document.createElement("a");
        link.href = r.data.signedUrl;
        link.referrerPolicy = "no-referrer";
        link.download = name;
        link.click();
        return;
      }
      if (file) {
        const ext = (
          {
            "image/jpeg": "jpg",
            "image/png": "png",
            "application/pdf": "pdf",
          } as Record<string, string>
        )[file.type];
        if (!ext || !file.size || file.size > 3145728) throw Error();
        const filename = crypto.randomUUID() + "-file." + ext;
        const r = await store.upload(prefix + "/" + filename, file, {
          cacheControl: "0",
          upsert: false,
        });
        if (r.error) throw r.error;
        const linked = await client.rpc(
          receipt ? "link_receipt" : "link_proof",
          { ws, eid, filename },
        );
        if (linked.error) throw linked.error;
      }
      const r = await client
        .from("attachments")
        .select("name")
        .eq("workspace_id", ws)
        .eq(receipt ? "expense_id" : "settlement_id", eid);
      if (r.error) throw r.error;
      setFiles(r.data.map((x) => x.name));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-2">
      <button className={button} disabled={busy} onClick={() => handle()}>
        {busy ? "…" : label}
      </button>
      {upload && (
        <label>
          {label} · JPG / PNG / PDF ≤ 3 MiB
          <input
            type="file"
            className="block w-full"
            disabled={busy}
            accept="image/jpeg,image/png,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handle(f);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {files?.length === 0 && (
        <span>{id ? "Belum ada berkas" : "No files"}</span>
      )}
      {files?.map((name, i) => (
        <button
          className={button}
          key={name}
          disabled={busy}
          onClick={() => handle(undefined, name)}
        >
          {label} {i + 1}
        </button>
      ))}
      {error && (
        <span role="alert">
          {id
            ? "Periksa akses, ukuran dan jenis berkas."
            : "Check access, file size and type."}
        </span>
      )}
    </div>
  );
}
