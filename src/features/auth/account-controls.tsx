"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { closeAccountLocalDb, getAccountLocalDb, purgeAccountLocalDb } from "@/lib/offline/db";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

export function LogoutButton({ accountId }: { accountId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const query = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (pendingCount > 0 && !dialog.current?.open) dialog.current?.showModal();
    if (pendingCount === 0 && dialog.current?.open) dialog.current.close();
  }, [pendingCount]);

  async function inspect() {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const db = getAccountLocalDb(accountId);
      if (!db) { setMessage(t("logoutStorageError")); return; }
      const count = await db.outbox.count();
      if (count > 0) { setPendingCount(count); return; }
      await finish(false);
    } catch { setMessage(t("logoutFailed")); }
    finally { setBusy(false); }
  }

  async function exportPending() {
    try {
      const db = getAccountLocalDb(accountId);
      if (!db) throw new Error("Storage unavailable");
      const records = await db.outbox.toArray();
      const blob = new Blob([JSON.stringify({ accountId, exportedAt: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `serencana-pending-${accountId}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { setMessage(t("logoutStorageError")); }
  }

  async function finish(discard: boolean) {
    if (discard && !window.confirm(`${pendingCount} ${t("discardConfirm")}`)) return;
    setBusy(true); setMessage("");
    let signedOut = false;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Auth unavailable");
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      signedOut = true;
      if (discard) await purgeAccountLocalDb(accountId);
      else closeAccountLocalDb(accountId);
    } catch {
      if (signedOut) window.alert(t("localDeleteFailed"));
      else setMessage(t("logoutFailed"));
    } finally {
      if (signedOut) {
        localStorage.removeItem("serencana.device.account");
        document.cookie="serencana_offline_actor=; Max-Age=0; Path=/; SameSite=Lax";
        document.cookie = "serencana_locale=; Max-Age=0; Path=/; SameSite=Lax";
        document.cookie = "serencana_theme=; Max-Age=0; Path=/; SameSite=Lax";
        query.clear();
        setPendingCount(0);
        router.replace("/login"); router.refresh();
      }
      setBusy(false);
    }
  }

  return <div><Button variant="secondary" disabled={busy} onClick={inspect}>{t("logout")}</Button>{message && <p role="alert" className="mt-2 text-sm">{message}</p>}
    <dialog ref={dialog} onClose={() => setPendingCount(0)} className="m-auto max-w-md rounded border border-border bg-surface p-6 text-foreground shadow-xl backdrop:bg-black/70">
      <h2 className="font-serif text-2xl">{t("pendingChanges")}</h2>
      <p className="mt-3 text-sm">{pendingCount} {t("logoutWarning")}</p>
      <p className="mt-2 text-sm text-secondary-foreground">{t("syncUnavailable")}</p>
      <div className="mt-6 flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void finish(false)}>{t("keepLocal")}</Button><Button variant="secondary" disabled={busy} onClick={() => void exportPending()}>{t("exportPending")}</Button><Button variant="destructive" disabled={busy} onClick={() => void finish(true)}>{t("discardLocal")}</Button><Button variant="ghost" onClick={() => setPendingCount(0)}>{t("cancel")}</Button></div>
    </dialog>
  </div>;
}
