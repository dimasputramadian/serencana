import React, { useState, useRef } from "react";
import type { Download } from "../sync/projection";
import {
  states,
  summary,
  type Item,
  type Details,
  type Logistics,
} from "./model";
const field =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground";
const button =
  "min-h-11 rounded-lg border border-border px-4 py-2 hover:border-primary disabled:opacity-50";
export function Checklist({
  data,
  actor,
  id,
  blocked,
  send,
}: {
  data: Download;
  actor: string;
  id: boolean;
  blocked: boolean;
  send: (cmd: Logistics) => Promise<void>;
}) {
  const t = (a: string, b: string) => (id ? a : b);
  const labels = [
    t("Belum siap", "Pending"),
    t("Disiapkan", "In progress"),
    t("Siap", "Ready"),
  ];
  const [form, setForm] = useState<Item | null | undefined>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const retry = useRef<Logistics | null>(null);
  const items = data.items ?? [],
    { count, percent, total } = summary(items);
  const money = (n: number | bigint) =>
    "Rp " + n.toLocaleString(id ? "id-ID" : "en-US");
  const tasks = data.boards.flatMap((b) =>
    b.tasks
      .filter((x) => !x.archived_at)
      .map((x) => ({
        id: x.id,
        title: b.board.name + " / " + x.title,
        board: b.board.id,
      })),
  );
  const editable =
    !data.archived &&
    data.members.some((m) => m.user_id === actor && m.role !== "viewer");
  const disabled = busy || blocked;
  async function write(row: Item | null, payload: Details, remove = false) {
    const command: Logistics = {
      operationId: crypto.randomUUID(),
      accountId: actor,
      workspaceId: data.id,
      boardId: data.id,
      entityId: row?.id ?? crypto.randomUUID(),
      baseVersion: row?.version ?? 0,
      action: remove
        ? "logistics.delete"
        : row
          ? "logistics.edit"
          : "logistics.create",
      payload,
    };
    const last = retry.current;
    const cmd =
      last &&
      last.action === command.action &&
      (!row || row.id === last.entityId) &&
      command.baseVersion === last.baseVersion &&
      JSON.stringify(last.payload) === JSON.stringify(payload)
        ? last
        : command;
    retry.current = cmd;
    setBusy(true);
    setError("");
    try {
      await send(cmd);
      retry.current = null;
      setForm(undefined);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "40001"
          ? t(
              "Data berubah. Salin draf lalu muat ulang.",
              "Item changed. Copy your draft and reload.",
            )
          : t(
              "Gagal menyimpan. Periksa izin, tautan, dan koneksi.",
              "Save failed. Check permissions, links and connection.",
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid min-w-0 gap-4">
      <h2 className="font-serif text-2xl">{t("Logistik", "Logistics")}</h2>
      {items.length ? (
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-wrap justify-between gap-2">
            <strong>
              {count}/{items.length} {t("siap", "ready")} · {percent}%
            </strong>
            <span>
              {t("Estimasi", "Estimate")} ·{" "}
              {items.some((x) => x.estimated_idr !== null) ? money(total) : "—"}
            </span>
          </div>
          <progress
            aria-label={t("Kesiapan", "Readiness")}
            className="w-full accent-primary"
            value={count}
            max={items.length}
          />
        </div>
      ) : (
        <p>{t("Belum ada barang.", "No items yet.")}</p>
      )}
      {error && <p role="alert">{error}</p>}
      {editable &&
        (form === undefined ? (
          <button
            className={button + " justify-self-start text-primary"}
            disabled={disabled}
            onClick={() => setForm(null)}
          >
            + {t("Tambah barang", "Add item")}
          </button>
        ) : (
          <form
            className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget),
                val = (k: string) => String(fd.get(k) ?? "").trim();
              const details: Details = {
                name: val("name"),
                unit: val("unit"),
                notes: val("notes"),
                category: val("category"),
                status: val("status") as Details["status"],
                pic_id: val("pic") || null,
                task_id: val("task") || null,
                deadline: val("deadline") || null,
                estimated_idr: val("cost") ? Number(val("cost")) : null,
                quantity: Number(val("quantity")),
              };
              if (!details.name || !details.unit) {
                setError(t("Isi nama dan satuan.", "Enter name and unit."));
                return;
              }
              void write(form, details);
            }}
          >
            <label>
              {t("Barang", "Item")}
              <input
                required
                maxLength={120}
                className={field}
                name="name"
                defaultValue={form?.name}
              />
            </label>
            <label>
              {t("Kategori", "Category")}
              <input
                className={field}
                name="category"
                maxLength={80}
                list="categories"
                defaultValue={form?.category}
              />
            </label>
            <datalist id="categories">
              {Array.from(new Set(items.map((x) => x.category))).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <label>
              {t("Jumlah", "Quantity")}
              <input
                required
                className={field}
                name="quantity"
                type="number"
                min="0.001"
                step="0.001"
                max="999999999"
                defaultValue={form?.quantity ?? 1}
              />
            </label>
            <label>
              {t("Satuan", "Unit")}
              <input
                required
                className={field}
                name="unit"
                maxLength={24}
                defaultValue={form?.unit ?? "pcs"}
              />
            </label>
            <label>
              PIC
              <select
                className={field}
                name="pic"
                defaultValue={form?.pic_id ?? ""}
              >
                <option value="">—</option>
                {data.members.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Tenggat", "Deadline")}
              <input
                className={field}
                type="date"
                name="deadline"
                defaultValue={form?.deadline ?? ""}
              />
            </label>
            <label>
              Status
              <select
                className={field}
                name="status"
                defaultValue={form?.status}
              >
                {states.map((s, i) => (
                  <option value={s} key={s}>
                    {labels[i]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Estimasi total (Rp)", "Total estimate (IDR)")}
              <input
                className={field}
                name="cost"
                type="number"
                step="1"
                min="0"
                max={Number.MAX_SAFE_INTEGER}
                defaultValue={form?.estimated_idr ?? ""}
              />
            </label>
            <label>
              {t("Tugas terkait", "Linked task")}
              <select
                className={field}
                name="task"
                defaultValue={form?.task_id ?? ""}
              >
                <option value="">—</option>
                {tasks.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Catatan", "Notes")}
              <textarea
                className={field}
                name="notes"
                maxLength={3000}
                defaultValue={form?.notes}
              />
            </label>
            <button className={button + " text-primary"} disabled={disabled}>
              {busy ? "…" : t("Simpan", "Save")}
            </button>
            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={() => {
                setForm(undefined);
                setError("");
              }}
            >
              {t("Batal", "Cancel")}
            </button>
          </form>
        ))}
      {items.map((x) => {
        const task = tasks.find((y) => y.id === x.task_id);
        return (
          <article
            key={x.id}
            className="grid min-w-0 gap-2 rounded-xl border border-border p-4 [overflow-wrap:anywhere]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <strong>
                {x.name} · {x.quantity} {x.unit}
              </strong>
              <label>
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  disabled={!editable || disabled || form !== undefined}
                  checked={x.status === "ready"}
                  onChange={() =>
                    write(x, {
                      ...x,
                      status: x.status === "ready" ? "pending" : "ready",
                    })
                  }
                />{" "}
                {labels[states.indexOf(x.status)]}
              </label>
            </div>
            <p>
              {[
                x.category,
                data.members.find((m) => m.id === x.pic_id)?.full_name,
                x.deadline,
                x.estimated_idr !== null ? money(x.estimated_idr) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {x.notes && <p className="whitespace-pre-wrap">{x.notes}</p>}
            {task && (
              <a
                className="text-primary underline"
                href={"/w/" + data.id + "/boards/" + task.board}
              >
                {task.title}
              </a>
            )}
            {editable && form === undefined && (
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  disabled={disabled}
                  onClick={() => {
                    setForm(x);
                    window.scrollTo(0, 0);
                  }}
                >
                  {t("Sunting", "Edit")}
                </button>
                <button
                  className={button}
                  disabled={disabled}
                  onClick={() => {
                    if (confirm(t("Hapus barang?", "Delete item?")))
                      void write(x, x, true);
                  }}
                >
                  {t("Hapus", "Delete")}
                </button>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
