"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { useHydrated } from "@/lib/use-hydrated";
import { getAccountLocalDb, purgeAccountLocalDb } from "@/lib/offline/db";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { lockDownloads } from "../sync/store";
import { eraseAccount } from "./erase-account";
import { Button } from "@/components/ui/button";
export function DeleteAccount({ actor }: { actor: string }) {
  const ready = useHydrated(),
    id = useI18n().locale === "id";
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const t = (a: string, b: string) => (id ? a : b);
  return (
    <details className="mt-8 rounded border border-border p-4">
      <summary>{t("Hapus akun", "Delete account")}</summary>
      <p className="my-3">
        {t(
          "Ekspor data dan sinkronkan semua perangkat dahulu. Alihkan kepemilikan dan selesaikan saldo. Masuk kembali dalam 5 menit terakhir. Profil dianonimkan. Riwayat dan berkas bersama tetap disimpan.",
          "Export your data and sync every device first. Transfer ownership and resolve outstanding balances. Sign in again within five minutes. Your profile will be anonymized. Shared records and files are retained.",
        )}
      </p>
      <a
        className="text-primary underline"
        href="/login?next=/settings/account"
      >
        {t("Masuk kembali", "Sign in again")}
      </a>
      <form
        className="mt-3 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !navigator.onLine) {
            setMessage(t("Perlu koneksi.", "Connect to continue."));
            return;
          }
          const email = String(new FormData(e.currentTarget).get("email"));
          if (
            !confirm(
              t(
                "Hapus akun secara permanen?",
                "Permanently delete this account?",
              ),
            )
          )
            return;
          setBusy(true);
          try {
            const db = getAccountLocalDb(actor);
            if (!db || (await db.outbox.count())) {
              setMessage(
                t(
                  "Periksa penyimpanan dan selesaikan antrean dulu.",
                  "Check local storage and clear pending work first.",
                ),
              );
              return;
            }
            const result = await eraseAccount(actor, email);
            if (result === "blocked") {
              setMessage(
                t(
                  "Periksa kepemilikan, saldo, dan transfer terbuka.",
                  "Check ownership, balances and open transfers.",
                ),
              );
              return;
            }
            if (result !== "done" && result !== "pending") {
              setMessage(
                t(
                  "Periksa email dan masuk kembali.",
                  "Check your email and sign in again.",
                ),
              );
              return;
            }
            lockDownloads();
            if (result === "pending")
              alert(
                t(
                  "Profil dinonaktifkan. Pembersihan masih diproses.",
                  "Profile disabled. Cleanup pending.",
                ),
              );
            try {
              await purgeAccountLocalDb(actor);
            } catch {
              alert(
                t(
                  "Hapus data situs di perangkat ini.",
                  "Clear this device’s site data.",
                ),
              );
            }
            try {
              await createSupabaseBrowserClient()?.auth.signOut({
                scope: "local",
              });
            } finally {
              window.location.replace("/login");
            }
          } catch {
            setMessage(
              t(
                "Gagal memverifikasi. Periksa status akun.",
                "Could not verify. Check account status.",
              ),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          {t("Ketik email akun", "Type your account email")}
          <input
            type="email"
            className="block w-full rounded border border-border bg-background p-3"
            autoComplete="off"
            required
            name="email"
          />
        </label>
        <Button type="submit" variant="destructive" disabled={!ready || busy}>
          {t("Hapus akun", "Delete account")}
        </Button>
        {message && <p role="alert">{message}</p>}
      </form>
    </details>
  );
}
