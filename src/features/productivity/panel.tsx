import React, { useState, useRef } from "react";
import type { Download } from "../sync/projection";
import { rp } from "../finance/model";
import { button, field } from "../finance/form";
import {
  budgetTotals,
  type Details,
  type Entry,
  type Mode,
  type Productivity,
} from "./model";

export function ProductivityPanel({
  data,
  actor,
  id,
  mode,
  blocked,
  send,
}: {
  data: Download;
  actor: string;
  id: boolean;
  mode: Mode;
  blocked: boolean;
  send: (cmd: Productivity) => Promise<void>;
}) {
  const t = (a: string, b: string) => (id ? a : b);
  const labels: Record<Mode, string> = {
    notes: t("Catatan", "Notes"),
    calendar: t("Kalender", "Calendar"),
    budget: t("Anggaran", "Budget"),
  };
  const member = data.members.find((m) => m.user_id === actor);
  const canWrite =
    member &&
    !data.archived &&
    member.role !== "viewer" &&
    (mode !== "budget" || member.role === "admin" || member.role === "owner");
  const [form, setForm] = useState<Entry | null | undefined>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const retry = useRef<Productivity | null>(null);
  const rows = (data.productivity ?? [])
    .filter((x) => x.module_key === mode)
    .sort((a, b) =>
      mode === "calendar"
        ? (a.event_on ?? "").localeCompare(b.event_on ?? "")
        : Number(b.pinned) - Number(a.pinned),
    );
  const deadlines = data.boards
    .flatMap((b) => b.tasks.filter((x) => x.due_date && !x.archived_at))
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  async function save(row: Entry | null, payload: Details, remove = false) {
    const action = remove
      ? "productivity.delete"
      : row
        ? "productivity.edit"
        : "productivity.create";
    const prev = retry.current;
    const command: Productivity =
      prev &&
      prev.action === action &&
      prev.baseVersion === (row?.version ?? 0) &&
      (!row || row.id === prev.entityId) &&
      JSON.stringify(prev.payload) === JSON.stringify(payload)
        ? prev
        : {
            action,
            payload,
            accountId: actor,
            workspaceId: data.id,
            boardId: data.id,
            operationId: crypto.randomUUID(),
            entityId: row?.id ?? crypto.randomUUID(),
            baseVersion: row?.version ?? 0,
          };
    retry.current = command;
    setBusy(true);
    setError("");
    try {
      await send(command);
      retry.current = null;
      setForm(undefined);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "40001"
          ? t(
              "Versi berubah. Simpan draf sebelum memuat ulang.",
              "Version changed. Save your draft before reloading.",
            )
          : t(
              "Gagal menyimpan. Periksa izin dan data.",
              "Could not save. Check permissions and values.",
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid min-w-0 gap-4">
      <h2 className="font-serif text-2xl">{labels[mode]}</h2>
      {error && <p role="alert">{error}</p>}
      {canWrite && form === undefined && (
        <button
          className={button + " justify-self-start"}
          disabled={blocked || busy}
          onClick={() => setForm(null)}
        >
          {t("Tambah", "Add")}
        </button>
      )}
      {canWrite && form !== undefined && (
        <form
          className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              value = (k: string) => String(fd.get(k) ?? "").trim();
            void save(form, {
              module_key: mode,
              title: value("title"),
              body: value("body"),
              event_on: value("date") || null,
              amount_idr: value("amount") ? Number(value("amount")) : null,
              category: value("category") || null,
              pinned: fd.has("pin"),
            });
          }}
        >
          <label>
            {t("Judul", "Title")}
            <input
              name="title"
              className={field}
              required
              maxLength={120}
              defaultValue={form?.title}
            />
          </label>
          {mode === "calendar" && (
            <label>
              {t("Tanggal", "Date")}
              <input
                name="date"
                className={field}
                type="date"
                required
                defaultValue={form?.event_on ?? ""}
              />
            </label>
          )}
          {mode === "budget" ? (
            <>
              <label>
                {t("Batas (Rp)", "Limit (IDR)")}
                <input
                  name="amount"
                  className={field}
                  type="number"
                  min={1}
                  max={1000000000000}
                  required
                  defaultValue={form?.amount_idr ?? ""}
                />
              </label>
              <label>
                {t(
                  "Kategori (kosong untuk ruang)",
                  "Category (blank for workspace)",
                )}
                <input
                  name="category"
                  className={field}
                  maxLength={60}
                  defaultValue={form?.category ?? ""}
                />
              </label>
            </>
          ) : (
            <label className="sm:col-span-2">
              {t("Isi", "Details")}
              <textarea
                name="body"
                className={field}
                rows={6}
                maxLength={20000}
                defaultValue={form?.body}
              />
            </label>
          )}
          {mode === "notes" && (
            <label>
              <input name="pin" type="checkbox" defaultChecked={form?.pinned} />{" "}
              {t("Sematkan", "Pin")}
            </label>
          )}
          <button className={button} disabled={busy || blocked}>
            {t("Simpan", "Save")}
          </button>
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => setForm(undefined)}
          >
            {t("Batal", "Cancel")}
          </button>
        </form>
      )}
      {!rows.length && <p>{t("Belum ada entri.", "No entries yet.")}</p>}
      {rows.map((row) => {
        const totals =
          mode === "budget" ? budgetTotals(data, row.category) : null;
        const limit = BigInt(row.amount_idr ?? 0),
          warning = totals && totals.actual >= limit;
        return (
          <article
            key={row.id}
            className="grid gap-2 rounded-lg border border-border p-4 [overflow-wrap:anywhere]"
          >
            <h3 className="font-semibold">
              {row.title}
              {row.pinned && " · " + t("Disematkan", "Pinned")}
            </h3>
            {row.event_on && (
              <time dateTime={row.event_on}>{row.event_on}</time>
            )}
            {row.body && <p className="whitespace-pre-wrap">{row.body}</p>}
            {totals && (
              <>
                <p>
                  {row.category ?? t("Ruang kerja", "Workspace")} · {rp(limit)}
                </p>
                <p>
                  {t("Estimasi logistik", "Logistics estimate")}{" "}
                  {rp(totals.estimated)} · {t("Aktual", "Actual")}{" "}
                  {rp(totals.actual)}
                </p>
                {warning && (
                  <strong className="text-warning">
                    {t("Batas anggaran tercapai", "Budget limit reached")}
                  </strong>
                )}
              </>
            )}
            {canWrite && form === undefined && (
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  disabled={busy || blocked}
                  onClick={() => setForm(row)}
                >
                  {t("Sunting", "Edit")}
                </button>
                <button
                  className={button}
                  disabled={busy || blocked}
                  onClick={() => {
                    if (confirm(t("Hapus entri?", "Delete entry?")))
                      void save(row, row, true);
                  }}
                >
                  {t("Hapus", "Delete")}
                </button>
              </div>
            )}
          </article>
        );
      })}
      {mode === "calendar" && (
        <section className="grid gap-2">
          <h3 className="font-semibold">
            {t("Tenggat tugas", "Task deadlines")}
          </h3>
          {deadlines.map((task) => (
            <p key={task.id}>
              <time dateTime={task.due_date ?? undefined}>{task.due_date}</time>{" "}
              · {task.title}
            </p>
          ))}
          {!deadlines.length && (
            <p>{t("Belum ada tenggat.", "No deadlines yet.")}</p>
          )}
        </section>
      )}
    </section>
  );
}
