import { useState, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Download } from "../sync/projection";
import { balances, rp, limit } from "./model";
import { simplify, type Transfer } from "./settlements";
import { button, field } from "./form";
export function Settlements({
  data,
  actor,
  id,
  proof,
}: {
  data: Download;
  actor: string;
  id: boolean;
  proof: (s: Transfer, canWrite: boolean) => ReactNode;
}) {
  const t = (a: string, b: string) => (id ? a : b),
    me = data.members.find((m) => m.user_id === actor)?.id;
  const name = (m: string) =>
    data.members.find((x) => x.id === m)?.full_name ??
    t("Mantan anggota", "Former member");
  const payments = data.settlements ?? [];
  const { amounts } = balances(
    (data.expenses ?? []).filter((e) => !e.pending),
    payments,
  );
  const { disputed, suggestions } = simplify(amounts, payments);
  const [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false);
  const [details, setDetails] = useState<{
    forId: string;
    text: string;
  } | null>(null);
  const last = useRef({ key: "", op: "" }),
    router = useRouter();
  const blocked = busy || !!data.expenses?.some((e) => e.pending);
  const open = payments.some((s) =>
    ["pending", "submitted"].includes(s.status),
  );
  const labels = {
    pending: t("Usulan", "Proposed"),
    submitted: t("Menunggu penerima", "Awaiting recipient"),
    confirmed: t("Dikonfirmasi", "Confirmed"),
    rejected: t("Ditolak", "Rejected"),
    cancelled: t("Dibatalkan", "Cancelled"),
  };
  async function call(
    action: string,
    row?: Transfer,
    recipient?: string,
    amount?: number,
  ) {
    if (blocked || data.archived || !navigator.onLine) {
      setFailed(true);
      return;
    }
    if (
      action !== "propose" &&
      !confirm(
        t(
          "Periksa catatan transfer eksternal. Lanjutkan?",
          "Check the external transfer record. Continue?",
        ),
      )
    )
      return;
    const key = JSON.stringify([
      action,
      row?.id,
      row?.version,
      recipient,
      amount,
      data.ledger,
    ]);
    if (last.current.key !== key)
      last.current = { key, op: crypto.randomUUID() };
    const cmd = {
      workspaceId: data.id,
      accountId: actor,
      operationId: last.current.op,
      entityId: row?.id ?? last.current.op,
      action: "settlement." + action,
      baseVersion: row?.version ?? data.ledger,
      payload: { recipient_id: recipient, amount_idr: amount },
    };
    setBusy(true);
    setFailed(false);
    setDetails(null);
    try {
      const client = createSupabaseBrowserClient();
      if (!client || !navigator.onLine) throw Error();
      const result = await client.rpc("settlement_write", { cmd });
      if (result.error) throw Error();
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  async function method(person: string, change?: string) {
    setDetails(null);
    setFailed(false);
    setBusy(true);
    try {
      const client = createSupabaseBrowserClient();
      if (!client || !navigator.onLine) throw Error();
      const { data: text, error } = await client.rpc("payment_details", {
        ws: data.id,
        person,
        change_to: change ?? null,
      });
      if (error) throw Error();
      setDetails({
        forId: person,
        text:
          change !== undefined
            ? t("Disimpan", "Saved")
            : text || t("Tidak tersedia", "Unavailable"),
      });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const reveal = (person: string) => (
    <>
      {details?.forId === person ? (
        <button className={button} onClick={() => setDetails(null)}>
          {details.text} · {t("Tutup", "Hide")}
        </button>
      ) : (
        <button
          className={button}
          disabled={busy}
          onClick={() => method(person)}
        >
          {t("Lihat tujuan transfer", "Reveal payment details")} ••••
        </button>
      )}
    </>
  );
  if (!me) return null;
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface p-4">
      <h3 className="font-serif text-xl">{t("Pelunasan", "Settlement")}</h3>
      <p>
        {t(
          "Transfer dilakukan di luar aplikasi. Hanya konfirmasi penerima yang mengubah saldo.",
          "Transfer outside the app. Only recipient confirmation changes balances.",
        )}
      </p>
      {failed || disputed ? (
        <p role="alert">
          {t(
            "Belum terselesaikan. Periksa riwayat bersama penerima sebelum melanjutkan. Jangan transfer ulang.",
            "Unresolved. Check the history with the recipient before continuing. Do not pay again.",
          )}
        </p>
      ) : (
        !open &&
        !suggestions.length && (
          <strong>{t("Semua saldo lunas", "All balances settled")}</strong>
        )
      )}
      {!data.archived && (
        <details>
          <summary>{t("Tujuan transfer saya", "My payment details")}</summary>
          {reveal(me)}
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              void method(me, String(new FormData(form).get("details") ?? ""));
              form.reset();
            }}
          >
            <label>
              {t(
                "Bank/dompet dan nomor. Kosongkan untuk menghapus.",
                "Bank or wallet and number. Clear to remove.",
              )}
              <input
                className={field}
                autoComplete="off"
                maxLength={180}
                name="details"
              />
            </label>
            <button disabled={busy} className={button}>
              {t("Simpan", "Save")}
            </button>
          </form>
        </details>
      )}
      {suggestions.map(({ from, to, amount }) => (
        <div key={from + to}>
          <p>
            {name(from)} → {name(to)} · {rp(amount)}
          </p>
          {from === me &&
            !data.archived &&
            !payments.some(
              (p) =>
                p.sender_id === me &&
                p.recipient_id === to &&
                ["submitted", "pending"].includes(p.status),
            ) && (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void call(
                    "propose",
                    undefined,
                    to,
                    Number(new FormData(e.currentTarget).get("amount")),
                  );
                }}
              >
                <label>
                  {t("Nominal (Rp)", "Amount (IDR)")}
                  <input
                    key={amount.toString()}
                    type="number"
                    className={field}
                    required
                    name="amount"
                    min={1}
                    max={amount > BigInt(limit) ? limit : Number(amount)}
                    defaultValue={
                      amount > BigInt(limit) ? limit : Number(amount)
                    }
                  />
                </label>
                <button className={button} disabled={blocked}>
                  {t("Buat usulan", "Propose transfer")}
                </button>
              </form>
            )}
        </div>
      ))}
      <strong>{t("Riwayat transfer", "Transfer history")}</strong>
      {payments.map((s) => {
        const sender = me === s.sender_id,
          recipient = me === s.recipient_id,
          pending = s.status === "pending",
          submitted = s.status === "submitted";
        return (
          <article
            key={s.id}
            className="grid min-w-0 gap-2 border-t border-border py-2"
          >
            <p>
              {name(s.sender_id)} → {name(s.recipient_id)} · {rp(s.amount_idr)}{" "}
              · {labels[s.status]}
            </p>
            <small>
              {new Date(s.updated_at).toLocaleString(id ? "id" : "en")}
            </small>
            {(sender || recipient) && (
              <details>
                <summary>{t("Bukti", "Proof")}</summary>
                {proof(s, sender && (pending || submitted) && !data.archived)}
              </details>
            )}
            {sender && pending && (
              <>
                {reveal(s.recipient_id)}
                <button
                  disabled={blocked}
                  className={button}
                  onClick={() => call("submit", s)}
                >
                  {t("Saya sudah transfer", "I have transferred")}
                </button>
              </>
            )}
            {sender && (pending || submitted) && (
              <button
                className={button}
                disabled={blocked}
                onClick={() => call("cancel", s)}
              >
                {t("Batalkan", "Cancel")}
              </button>
            )}
            {recipient && submitted && (
              <>
                <button
                  disabled={blocked}
                  className={button + " text-primary"}
                  onClick={() => call("confirm", s)}
                >
                  {t("Konfirmasi diterima", "Confirm received")}
                </button>
                <button
                  className={button}
                  disabled={blocked}
                  onClick={() => call("reject", s)}
                >
                  {t("Tolak", "Reject")}
                </button>
              </>
            )}
          </article>
        );
      })}
    </section>
  );
}
