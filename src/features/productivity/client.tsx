"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useWorkspaceSync } from "../sync/provider";
import { useOnline } from "../workspaces/forms";
import { button, field } from "../finance/form";
import type { Download } from "../sync/projection";
import type { Mode } from "./model";
import { ProductivityPanel } from "./panel";

export function ProductivityView({
  initial,
  actor,
  mode,
}: {
  initial: Download;
  actor: string;
  mode: Mode;
}) {
  const sync = useWorkspaceSync(),
    online = useOnline(),
    id = useI18n().locale === "id",
    router = useRouter();
  return (
    <ProductivityPanel
      data={sync?.local?.view ?? initial}
      actor={actor}
      id={id}
      mode={mode}
      blocked={
        !!sync?.blocked || (!online && !(mode === "notes" && sync?.local))
      }
      send={async (cmd) => {
        if (mode === "notes" && sync?.local) return sync.queue(cmd);
        if (!navigator.onLine) throw Error();
        const client = createSupabaseBrowserClient();
        if (!client) throw Error();
        const { error } = await client.rpc("productivity_write", { cmd });
        if (error) throw Error(error.code);
        router.refresh();
      }}
    />
  );
}

type Document = {
  id: string;
  title: string;
  folder: string;
  author_id: string;
  object_name: string;
};
export function FilesView({
  ws,
  member,
  role,
  archived,
  initial,
}: {
  ws: string;
  member: string;
  role: string;
  archived: boolean;
  initial: Document[];
}) {
  const id = useI18n().locale === "id",
    t = (a: string, b: string) => (id ? a : b),
    online = useOnline(),
    router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function act(
    action: (
      client: NonNullable<ReturnType<typeof createSupabaseBrowserClient>>,
    ) => Promise<void>,
  ) {
    const client = createSupabaseBrowserClient();
    if (!client || !navigator.onLine || busy) return;
    setError(false);
    setBusy(true);
    try {
      await action(client);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid min-w-0 gap-4">
      <h2 className="font-serif text-2xl">{t("Berkas", "Files")}</h2>
      <p>
        {t(
          "JPG, PNG, PDF · maks. 3 MiB per berkas",
          "JPG, PNG, PDF · up to 3 MiB per file",
        )}
      </p>
      {error && (
        <p role="alert">
          {t("Gagal memproses berkas.", "Could not process file.")}
        </p>
      )}
      {!archived && role !== "viewer" && (
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget,
              values = new FormData(form),
              file = values.get("file");
            if (!(file instanceof File)) return;
            void act(async (client) => {
              const ext = (
                {
                  "image/jpeg": "jpg",
                  "image/png": "png",
                  "application/pdf": "pdf",
                } as Record<string, string>
              )[file.type];
              if (!ext || file.size <= 0 || file.size > 3145728) throw Error();
              const eid = crypto.randomUUID(),
                filename = eid + "-file." + ext;
              const upload = await client.storage
                .from("workspace-files")
                .upload(ws + "/document/" + filename, file, {
                  upsert: false,
                  cacheControl: "0",
                });
              if (upload.error) throw upload.error;
              const { error } = await client.rpc("manage_document", {
                ws,
                eid,
                filename,
                title: values.get("title"),
                folder: values.get("folder"),
                archive: false,
              });
              if (error) throw error;
              form.reset();
              router.refresh();
            });
          }}
        >
          <label>
            {t("Judul", "Title")}
            <input name="title" className={field} required maxLength={120} />
          </label>
          <label>
            {t("Folder", "Folder")}
            <input name="folder" className={field} maxLength={80} />
          </label>
          <label>
            {t("Berkas", "File")}
            <input
              name="file"
              className={field}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              required
            />
          </label>
          <button className={button} disabled={busy || !online}>
            {t("Unggah", "Upload")}
          </button>
        </form>
      )}
      {!initial.length && <p>{t("Belum ada berkas.", "No files yet.")}</p>}
      {initial.map((doc) => (
        <article
          key={doc.id}
          className="grid gap-2 rounded border border-border p-4 [overflow-wrap:anywhere]"
        >
          <strong>{doc.title}</strong>
          <p>{doc.folder}</p>
          <div className="flex flex-wrap gap-2">
            <button
              className={button}
              disabled={busy || !online}
              onClick={() =>
                act(async (client) => {
                  const r = await client.storage
                    .from("workspace-files")
                    .createSignedUrl(doc.object_name, 60, { download: true });
                  if (r.error) throw r.error;
                  const link = document.createElement("a");
                  link.href = r.data.signedUrl;
                  link.referrerPolicy = "no-referrer";
                  link.click();
                })
              }
            >
              {t("Unduh", "Download")}
            </button>
            {!archived &&
              (doc.author_id === member ||
                role === "admin" ||
                role === "owner") && (
                <button
                  className={button}
                  disabled={busy || !online}
                  onClick={() => {
                    if (!confirm(t("Arsipkan berkas?", "Archive file?")))
                      return;
                    void act(async (client) => {
                      const { error } = await client.rpc("manage_document", {
                        ws,
                        eid: doc.id,
                        filename: null,
                        title: null,
                        folder: null,
                        archive: true,
                      });
                      if (error) throw error;
                      router.refresh();
                    });
                  }}
                >
                  {t("Arsipkan", "Archive")}
                </button>
              )}
          </div>
        </article>
      ))}
    </section>
  );
}
