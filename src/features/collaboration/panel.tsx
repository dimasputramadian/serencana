"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/context";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Submit } from "../boards/editor";
import type { Snapshot } from "../boards/model";
import type { Member } from "../workspaces/model";
import { field, useOnline } from "../workspaces/forms";

export function Collaboration({
  data,
  task,
  members,
  submit,
  locked,
}: {
  data: Snapshot;
  task: string;
  members: Member[];
  submit: Submit;
  locked: boolean;
}) {
  const { locale } = useI18n(),
    id = locale === "id",
    online = useOnline();
  const [reply, setReply] = useState("");
  const [error, setError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const checks = data.checks?.filter((c) => c.task_id === task) ?? [];
  const comments = data.comments?.filter((c) => c.task_id === task) ?? [];
  const name = (key: string) =>
    members.find((m) => m.id === key)?.full_name || key.slice(0, 8);
  const options = members.map((m) => (
    <option value={m.id} key={m.id}>
      {name(m.id)}
    </option>
  ));
  async function upload(file: File) {
    const db = createSupabaseBrowserClient();
    setError(false);
    setUploading(true);
    try {
      const ext = (
        {
          "image/jpeg": "jpg",
          "image/png": "png",
          "application/pdf": "pdf",
        } as Record<string, string>
      )[file.type];
      if (!ext || !db || file.size > 3145728 || !file.size) throw Error();
      const key = crypto.randomUUID();
      const clean =
        (file.name
          .replace(/\.[^.]*$/, "")
          .replace(/[^A-Za-z0-9_-]/g, "_")
          .slice(0, 100) || "file") +
        "." +
        ext;
      const path = [
        data.board.workspace_id,
        "task",
        task,
        key + "-" + clean,
      ].join("/");
      const result = await db.storage
        .from("workspace-files")
        .upload(path, file);
      if (result.error) throw Error();
      submit("file.add", key, { taskId: task, path, name: clean });
    } catch {
      setError(true);
    } finally {
      setUploading(false);
    }
  }
  async function download(path: string) {
    setError(false);
    const signed = await createSupabaseBrowserClient()
      ?.storage.from("workspace-files")
      .createSignedUrl(path, 60, { download: true });
    if (!signed?.data) {
      setError(true);
      return;
    }
    const a = document.createElement("a");
    a.href = signed.data.signedUrl;
    a.rel = "noreferrer";
    a.click();
  }
  function thread(parent: string | null, depth = 0): React.ReactNode {
    return comments
      .filter((c) => c.parent_id === parent)
      .map((c) => (
        <article
          key={c.id}
          className={
            "border-l border-border pl-3 py-2 " +
            (depth > 0 && depth < 4 ? "ml-2" : "")
          }
        >
          <strong>{name(c.author_id)}</strong>{" "}
          <time className="text-xs text-secondary-foreground">
            {new Date(c.created_at)
              .toISOString()
              .slice(0, 16)
              .replace("T", " ")}{" "}
            UTC
          </time>
          <p className="whitespace-pre-wrap">
            {c.mentions.map((m) => "@" + name(m) + " ")}
            {c.body}
          </p>
          {!locked && (
            <Button variant="ghost" onClick={() => setReply(c.id)}>
              {id ? "Balas" : "Reply"}
            </Button>
          )}
          {thread(c.id, depth + 1)}
        </article>
      ));
  }
  return (
    <section className="mt-5 grid min-w-0 gap-3 border-t border-border pt-5 text-sm [overflow-wrap:anywhere]">
      <h3 className="text-lg font-semibold">
        {id ? "Daftar periksa" : "Checklist"} ·{" "}
        {checks.filter((c) => c.done).length}/{checks.length}
      </h3>
      {checks.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-2">
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={c.done}
              disabled={locked}
              onChange={() =>
                submit("check.toggle", c.id, {
                  taskId: task,
                  done: !c.done,
                  version: c.version,
                })
              }
            />
            {c.parent_id &&
              "↳ " + checks.find((x) => x.id === c.parent_id)?.title + " / "}
            {c.title} {c.member_id && "· " + name(c.member_id)}
          </label>
          {!locked && !checks.some((x) => x.parent_id === c.id) && (
            <Button
              variant="ghost"
              aria-label={(id ? "Hapus " : "Remove ") + c.title}
              onClick={() => {
                if (confirm(id ? "Hapus subtugas?" : "Remove subtask?"))
                  submit("check.remove", c.id, {
                    taskId: task,
                    version: c.version,
                  });
              }}
            >
              ×
            </Button>
          )}
        </div>
      ))}
      <form
        key={checks.length}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit("check.add", crypto.randomUUID(), {
            taskId: task,
            text: f.get("text"),
            parent: f.get("parent") || null,
            memberId: f.get("member") || null,
          });
        }}
      >
        <fieldset disabled={locked} className="grid min-w-0 gap-2">
          <label>
            {id ? "Subtugas" : "Subtask"}
            <Input name="text" required maxLength={200} />
          </label>
          <select
            className={field}
            aria-label={id ? "Induk" : "Parent"}
            name="parent"
          >
            <option value="">{id ? "Tanpa induk" : "No parent"}</option>
            {checks
              .filter((c) => !c.parent_id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
          </select>
          <select
            className={field}
            name="member"
            aria-label={id ? "Penanggung jawab" : "Assignee"}
          >
            <option value="">{id ? "Belum ditugaskan" : "Unassigned"}</option>
            {options}
          </select>
          <Button type="submit" variant="secondary">
            {id ? "Tambah" : "Add"}
          </Button>
        </fieldset>
      </form>
      <h3 className="text-lg font-semibold">{id ? "Diskusi" : "Discussion"}</h3>
      {thread(null)}
      <form
        key={"comment" + comments.length}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit("comment.add", crypto.randomUUID(), {
            taskId: task,
            parent: reply || null,
            text: f.get("text"),
            mentions: f.getAll("mention"),
          });
        }}
      >
        <fieldset className="grid min-w-0 gap-2" disabled={locked}>
          {reply && (
            <Button variant="ghost" onClick={() => setReply("")}>
              {id ? "Balas" : "Reply"} ·{" "}
              {name(comments.find((c) => c.id === reply)?.author_id ?? "")} ×
            </Button>
          )}
          <label>
            {id ? "Komentar" : "Comment"}
            <textarea className={field} required maxLength={4000} name="text" />
          </label>
          <details>
            <summary>{id ? "Sebut anggota" : "Mention members"}</summary>
            {members.map((m) => (
              <label className="block py-2" key={m.id}>
                <input type="checkbox" name="mention" value={m.id} /> @
                {name(m.id)}
              </label>
            ))}
          </details>
          <Button type="submit">{id ? "Kirim" : "Send"}</Button>
        </fieldset>
      </form>
      <h3 className="text-lg font-semibold">
        {id ? "Lampiran privat" : "Private attachments"}
      </h3>
      {data.files
        ?.filter((f) => f.task_id === task)
        .map((f) => (
          <button
            className="text-left text-primary"
            key={f.id}
            disabled={!online}
            onClick={() => download(f.path)}
          >
            {f.name} ↓
          </button>
        ))}
      <label>
        {id ? "Unggah" : "Upload"} · JPG, PNG, PDF ≤ 3 MiB
        <Input
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          disabled={!online || locked || uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </label>
      {uploading && <p role="status">…</p>}
      {error && (
        <p role="alert">
          {id
            ? "Berkas gagal diproses. Periksa ukuran dan akses."
            : "File failed. Check size and permissions."}
        </p>
      )}
    </section>
  );
}
