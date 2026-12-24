import React, { useState, type ReactNode } from "react";
import type { Download } from "../sync/projection";
import { allocate, limit, rp, type Draft, type Expense } from "./model";
import type { ReceiptSuggestion } from "../advanced/receipt";
export type RenderReceiptReview = (apply: (suggestion: ReceiptSuggestion) => void) => ReactNode;
export const field =
  "block w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-foreground";
export const button =
  "min-h-11 rounded-lg border border-border px-3 py-2 hover:border-primary disabled:opacity-50";
export function ExpenseForm({
  data,
  actor,
  id,
  row,
  save,
  cancel,
  busy,
  receiptReview,
}: {
  data: Download;
  actor: string;
  id: boolean;
  row: Expense | null;
  save: (p: Draft) => void;
  cancel: () => void;
  busy: boolean;
  receiptReview?: RenderReceiptReview;
}) {
  const t = (a: string, b: string) => (id ? a : b);
  const members = data.members,
    me = members.find((x) => x.user_id === actor)!;
  const [payer, setPayer] = useState(row?.payer_id ?? me.id),
    [mode, setMode] = useState<Draft["mode"]>(row?.mode ?? "equal");
  const [amount, setAmount] = useState(row?.amount_idr ?? 0);
  const [title, setTitle] = useState(row?.title ?? "");
  const [date, setDate] = useState(() => row?.spent_on ??
    new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
  const [selected, setSelected] = useState(
    row?.shares.map((s) => s.member_id) ?? members.map((m) => m.id),
  );
  const [inputs, setInputs] = useState<Record<string, number>>(
    Object.fromEntries(row?.shares.map((s) => [s.member_id, s.input]) ?? []),
  );
  const [exclude, setExclude] = useState(!!row && !selected.includes(payer));
  const [item, setItem] = useState(row?.logistics_item_id ?? "");
  const [task, setTask] = useState(row?.task_id ?? "");
  const weighted = mode === "weighted",
    exact = mode === "exact";
  const included = members.filter(
    (m) =>
      (mode === "equal" || selected.includes(m.id)) &&
      (!exclude || payer !== m.id),
  );
  let shares: Draft["shares"] = [];
  try {
    shares = allocate(
      amount,
      mode,
      included.map((m) => ({
        member_id: m.id,
        input: exact || weighted ? (inputs[m.id] ?? (weighted ? 1 : 0)) : 1,
      })),
    );
  } catch {
    /* invalid while editing */
  }
  return (
    <form
      className="grid min-w-0 gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!shares.length || busy) return;
        const fd = new FormData(event.currentTarget),
          get = (key: string) => String(fd.get(key) ?? "").trim();
        save({
          title: title.trim(),
          category: get("category"),
          amount_idr: amount,
          spent_on: date,
          payer_id: payer,
          task_id: task || null,
          logistics_item_id: item || null,
          mode,
          shares,
        });
      }}
    >
      {receiptReview?.((suggestion) => {
        if (suggestion.title) setTitle(suggestion.title);
        if (suggestion.amount !== undefined) setAmount(suggestion.amount);
        if (suggestion.date) setDate(suggestion.date);
      })}
      <label>
        {t("Judul", "Title")}
        <input
          required
          pattern=".*\S.*"
          maxLength={120}
          name="title"
          className={field}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label>
        {t("Jumlah (Rp)", "Amount (IDR)")}
        <input
          required
          className={field}
          type="number"
          min={1}
          max={limit}
          value={amount || ""}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
      </label>
      <label>
        {t("Tanggal", "Date")}
        <input
          className={field}
          required
          name="date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      <label>
        {t("Kategori", "Category")}
        <input
          required
          pattern=".*\S.*"
          maxLength={60}
          className={field}
          name="category"
          list="expense-categories"
          defaultValue={row?.category}
        />
      </label>
      <datalist id="expense-categories">
        {Array.from(
          new Set([
            t("Transportasi", "Transport"),
            t("Makanan", "Food"),
            t("Peralatan", "Supplies"),
            ...(data.expenses ?? []).map((e) => e.category),
          ]),
        ).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <label>
        {t("Pembayar", "Paid by")}
        <select
          className={field}
          value={payer}
          onChange={(e) => setPayer(e.target.value)}
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Pembagian", "Split")}
        <select
          className={field}
          value={mode}
          onChange={(e) => setMode(e.target.value as Draft["mode"])}
        >
          {["equal", "selected", "exact", "weighted"].map((k, i) => (
            <option value={k} key={k}>
              {
                (id
                  ? ["Rata", "Anggota terpilih", "Nominal", "Bobot"]
                  : ["Equal", "Selected members", "Exact", "Weighted"])[i]
              }
            </option>
          ))}
        </select>
      </label>
      <label className="sm:col-span-2">
        <input
          type="checkbox"
          checked={exclude}
          onChange={(e) => setExclude(e.target.checked)}
        />{" "}
        {t("Kecualikan pembayar", "Exclude payer")}
      </label>
      <fieldset className="grid min-w-0 gap-2 sm:col-span-2">
        <legend>{t("Porsi anggota", "Member shares")}</legend>
        {members.map((m) => (
          <div
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <label>
              <input
                type="checkbox"
                checked={included.includes(m)}
                disabled={mode === "equal" || (exclude && payer === m.id)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, m.id]
                      : selected.filter((v) => v !== m.id),
                  )
                }
              />{" "}
              {m.full_name}
            </label>
            {(weighted || exact) && included.includes(m) && (
              <input
                className="max-w-36 rounded border border-border bg-background p-2"
                type="number"
                aria-label={
                  m.full_name + (weighted ? t(" bobot", " weight") : " Rp")
                }
                min={weighted ? 1 : 0}
                max={limit}
                required
                value={inputs[m.id] ?? (weighted ? 1 : 0)}
                onChange={(e) =>
                  setInputs({ ...inputs, [m.id]: Number(e.target.value) })
                }
              />
            )}
            <span>
              {rp(shares.find((s) => s.member_id === m.id)?.amount_idr ?? 0)}
            </span>
          </div>
        ))}
        {!shares.length && (
          <p role="status">
            {t(
              "Pilih anggota dan pastikan jumlah pembagian tepat.",
              "Choose participants and check that allocations match the total.",
            )}
          </p>
        )}
      </fieldset>
      <label>
        {t("Barang", "Item")}
        <select
          className={field}
          value={item}
          onChange={(e) => {
            setItem(e.target.value);
            const linked = data.items?.find((i) => i.id === e.target.value);
            if (linked?.task_id) setTask(linked.task_id);
          }}
        >
          <option value="">—</option>
          {data.items?.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Tugas", "Task")}
        <select
          className={field}
          value={task}
          onChange={(e) => setTask(e.target.value)}
        >
          <option value="">—</option>
          {data.boards.flatMap((b) =>
            b.tasks
              .filter((x) => !x.archived_at)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {b.board.name} / {x.title}
                </option>
              )),
          )}
        </select>
      </label>
      <button
        disabled={!shares.length || busy}
        className={button + " text-primary"}
      >
        {busy ? "…" : t("Simpan", "Save")}
      </button>
      <button type="button" disabled={busy} className={button} onClick={cancel}>
        {t("Batal", "Cancel")}
      </button>
    </form>
  );
}
