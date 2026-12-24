import React, { useState, useRef, type ReactNode } from "react";
import {
  balances,
  rp,
  type Expense,
  type ExpenseCommand,
  type Draft,
} from "./model";
import { ExpenseForm, field, button, type RenderReceiptReview } from "./form";
import type { Download } from "../sync/projection";
export function Expenses({
  data,
  actor,
  id,
  online,
  blocked,
  send,
  receipts,
  offlineReceipt,
  receiptReview,
  children,
}: {
  data: Download;
  actor: string;
  id: boolean;
  online: boolean;
  blocked: boolean;
  send: (cmd: ExpenseCommand) => Promise<void>;
  receipts?: (expense: Expense, own: boolean) => ReactNode;
  offlineReceipt?: (expense: Expense) => ReactNode;
  receiptReview?: RenderReceiptReview;
  children?: ReactNode;
}) {
  const t = (a: string, b: string) => (id ? a : b),
    rows = data.expenses ?? [],
    me = data.members.find((m) => m.user_id === actor);
  const name = (mid: string) =>
    data.members.find((m) => m.id === mid)?.full_name ??
    t("Mantan anggota", "Former member");
  const editable = !data.archived && me && me.role !== "viewer";
  const [form, setForm] = useState<Expense | null | undefined>(),
    [filter, setFilter] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const last = useRef<ExpenseCommand | null>(null);
  const book = balances(
      rows.filter((x) => !x.pending),
      data.settlements,
    ),
    preview = balances(rows, data.settlements),
    pending = rows.some((x) => x.pending);
  async function submit(payload: Draft, row?: Expense | null, remove = false) {
    const action = remove
      ? "expense.void"
      : row
        ? "expense.edit"
        : "expense.create";
    if (busy || blocked || (!online && row)) return;
    const prev = last.current;
    const cmd: ExpenseCommand =
      prev &&
      prev.action === action &&
      (!row ||
        (row.id === prev.entityId && row.version === prev.baseVersion)) &&
      JSON.stringify(prev.payload) === JSON.stringify(payload)
        ? prev
        : {
            workspaceId: data.id,
            boardId: data.id,
            entityId: row?.id ?? crypto.randomUUID(),
            operationId: crypto.randomUUID(),
            accountId: actor,
            baseVersion: row?.version ?? 0,
            action,
            payload,
          };
    last.current = cmd;
    setBusy(true);
    setError("");
    try {
      await send(cmd);
      setForm(undefined);
      last.current = null;
    } catch (e) {
      setError(
        e instanceof Error && e.message === "40001"
          ? t(
              "Versi berubah. Salin draf sebelum muat ulang.",
              "Version changed. Copy your draft before reloading.",
            )
          : t(
              "Gagal menyimpan. Periksa akses, tautan, dan koneksi.",
              "Could not save. Check access, links and connectivity.",
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid min-w-0 gap-4 [overflow-wrap:anywhere]">
      <h2 className="font-serif text-2xl">{t("Keuangan", "Finance")}</h2>
      <div className="grid gap-2 rounded-xl border border-border bg-surface p-4">
        <p>{t("Total tercatat", "Recorded spend")}</p>
        <strong className="font-serif text-3xl text-primary">
          {rp(book.total)}
        </strong>
        {pending && (
          <p role="status">
            {t("Sementara termasuk antrean", "Provisional including pending")} ·{" "}
            {rp(preview.total)}
          </p>
        )}
        <p>{t("+ menerima, − membayar", "+ receives, − pays")}</p>
        {data.members.map((m) => (
          <div key={m.id} className="flex flex-wrap justify-between gap-2">
            <span>{m.full_name}</span>
            <span>
              {rp(book.amounts.get(m.id) ?? 0)}{" "}
              {pending && " → " + rp(preview.amounts.get(m.id) ?? 0)}
            </span>
          </div>
        ))}
      </div>
      {children}
      {error && <p role="alert">{error}</p>}
      {editable && form === undefined && (
        <button
          className={button + " justify-self-start text-primary"}
          disabled={blocked || busy}
          onClick={() => setForm(null)}
        >
          + {t("Catat pengeluaran", "Record expense")}
        </button>
      )}
      {editable && form !== undefined && (
        <ExpenseForm
          key={form?.id ?? "new"}
          data={data}
          actor={actor}
          row={form}
          id={id}
          busy={busy || blocked || (!online && !!form)}
          receiptReview={form === null && !blocked ? receiptReview : undefined}
          cancel={() => setForm(undefined)}
          save={(p) => submit(p, form)}
        />
      )}
      {!!data.frozen && (
        <p>
          {t(
            "Pengeluaran sebelum pelunasan dikunci.",
            "Expenses preceding settlement are locked.",
          )}
        </p>
      )}
      <label>
        {t("Cari judul atau kategori", "Search title or category")}
        <input
          className={field}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {!rows.length && <p>{t("Belum ada pengeluaran.", "No expenses yet.")}</p>}
      {rows
        .filter((e) =>
          (e.title + " " + e.category)
            .toLowerCase()
            .includes(filter.toLowerCase()),
        )
        .map((e) => {
          const own = e.created_by === me?.id;
          return (
            <article
              className="grid min-w-0 gap-2 rounded-xl border border-border p-4"
              key={e.id}
            >
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{e.title}</strong>
                <span>{rp(e.amount_idr)}</span>
              </div>
              <small>
                {e.category} · {e.spent_on} · {name(e.payer_id)}{" "}
                {e.pending
                  ? t(" · Menunggu", " · Pending")
                  : e.voided
                    ? t(" · Dibatalkan", " · Voided")
                    : ""}
              </small>
              <details>
                <summary>{t("Rincian", "Details")}</summary>
                {e.shares.map((s) => (
                  <p key={s.member_id}>
                    {name(s.member_id)} · {rp(s.amount_idr)}
                  </p>
                ))}
                <p>
                  {data.items?.find((x) => x.id === e.logistics_item_id)?.name}{" "}
                  {
                    data.boards
                      .flatMap((b) => b.tasks)
                      .find((x) => x.id === e.task_id)?.title
                  }
                </p>
                {online &&
                  !e.pending &&
                  me?.role !== "viewer" &&
                  receipts?.(e, own && !!editable && !e.voided)}
                {own && editable && !e.voided && offlineReceipt?.(e)}
              </details>
              {own &&
                editable &&
                online &&
                !e.pending &&
                !e.voided &&
                e.created_revision > (data.frozen ?? 0) &&
                form === undefined && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={button}
                      disabled={busy || blocked}
                      onClick={() => {
                        setForm(e);
                        window.scrollTo(0, 0);
                      }}
                    >
                      {t("Sunting", "Edit")}
                    </button>
                    <button
                      className={button}
                      disabled={busy || blocked}
                      onClick={() => {
                        if (
                          confirm(
                            t(
                              "Batalkan pengeluaran ini?",
                              "Void this expense?",
                            ),
                          )
                        )
                          void submit(e, e, true);
                      }}
                    >
                      {t("Batalkan", "Void")}
                    </button>
                  </div>
                )}
            </article>
          );
        })}
      <details>
        <summary>{t("Riwayat keuangan", "Financial history")}</summary>
        {data.audit?.map((a) => (
          <p key={a.revision}>
            {a.revision} · {name(a.actor)} · {a.action} ·{" "}
            {new Date(a.at).toLocaleDateString(id ? "id" : "en")}
          </p>
        ))}
      </details>
    </section>
  );
}
