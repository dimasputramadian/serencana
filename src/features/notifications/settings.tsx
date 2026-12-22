"use client";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useHydrated } from "@/lib/use-hydrated";
import { button, field } from "../finance/form";

export function NotificationSettings({
  id,
  start,
  diagnostics,
}: {
  id: boolean;
  start: { reminders: boolean; push_enabled: boolean };
  diagnostics: { devices: number; sent: number; failed: number };
}) {
  const ready = useHydrated(),
    t = (a: string, b: string) => (id ? a : b);
  const [reminders, setReminders] = useState(start.reminders),
    [push, setPush] = useState(start.push_enabled);
  const [state, setState] = useState<"ready" | "busy" | "ok" | "error">(
    "ready",
  );
  const [status, setStatus] = useState(diagnostics);
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  async function save(device?: boolean) {
    setState("busy");
    try {
      const client = createSupabaseBrowserClient();
      if (!client) throw Error();
      let desired = push;
      if (device !== undefined) {
        if (
          !key ||
          !("serviceWorker" in navigator) ||
          !("PushManager" in window)
        )
          throw Error();
        const reg = await navigator.serviceWorker.register("/sw.js");
        if (!reg.active) await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (device) {
          if ((await Notification.requestPermission()) !== "granted")
            throw Error();
          sub ??= await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
          });
          const json = sub.toJSON();
          const r = await client.rpc("update_push_subscription", {
            url: sub.endpoint,
            key: json.keys?.p256dh,
            secret: json.keys?.auth,
            remove: false,
          });
          if (r.error) throw r.error;
          desired = true;
        } else if (sub) {
          const r = await client.rpc("update_push_subscription", {
            url: sub.endpoint,
            key: null,
            secret: null,
            remove: true,
          });
          if (r.error) throw r.error;
          await sub.unsubscribe();
        }
      }
      const r = await client.rpc("save_notification_settings", {
        reminders,
        push_enabled: desired,
      });
      if (r.error) throw r.error;
      setPush(desired);
      const latest = await client.rpc("my_push_status");
      if (latest.data) setStatus(latest.data);
      setState("ok");
    } catch {
      setState("error");
    }
  }
  return (
    <section className="grid gap-3 rounded-lg border border-border p-4">
      <h2 className="font-serif text-xl">
        {t("Preferensi notifikasi", "Notification preferences")}
      </h2>
      <label>
        <input
          type="checkbox"
          checked={reminders}
          disabled={!ready}
          onChange={(e) => setReminders(e.target.checked)}
        />{" "}
        {t("Pengingat tenggat", "Deadline reminders")}
      </label>
      <label>
        <input
          type="checkbox"
          checked={push}
          disabled={!ready || !key}
          onChange={(e) => setPush(e.target.checked)}
        />{" "}
        {t("Izinkan push untuk akun ini", "Enable push for this account")}
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          className={button}
          disabled={!ready || state === "busy"}
          onClick={() => save()}
        >
          {t("Simpan", "Save")}
        </button>
        <button
          className={button}
          disabled={!ready || !key || state === "busy"}
          onClick={() => save(true)}
        >
          {t("Daftarkan perangkat", "Register device")}
        </button>
        <button
          className={button}
          disabled={!ready || !key || state === "busy"}
          onClick={() => save(false)}
        >
          {t("Hapus perangkat ini", "Remove this device")}
        </button>
      </div>
      <p>
        {t("Perangkat", "Devices")} {status.devices} ·{" "}
        {t("Diterima layanan push", "Accepted by push service")} {status.sent} ·{" "}
        {t("Gagal", "Failed")} {status.failed}
      </p>
      {!key && (
        <p>
          {t("Push belum dikonfigurasi.", "Push is awaiting configuration.")}
        </p>
      )}
      {state === "ok" && <p role="status">{t("Tersimpan.", "Saved.")}</p>}
      {state === "error" && (
        <p role="alert">
          {t(
            "Periksa izin browser dan konfigurasi.",
            "Check browser permissions and configuration.",
          )}
        </p>
      )}
    </section>
  );
}
export function FeedbackForm({ id }: { id: boolean }) {
  const ready = useHydrated(),
    [state, setState] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget,
          message = new FormData(form).get("message"),
          client = createSupabaseBrowserClient();
        if (!client) return;
        setBusy(true);
        try {
          const { error } = await client.rpc("submit_feedback", { message });
          if (error) throw error;
          form.reset();
          setState(id ? "Terkirim." : "Sent.");
        } catch {
          setState(
            id
              ? "Gagal mengirim. Coba lagi nanti."
              : "Could not send. Try later.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {id ? "Masukan" : "Feedback"}
        <textarea className={field} required maxLength={1200} name="message" />
      </label>
      <button className={button} disabled={!ready || busy}>
        {id ? "Kirim masukan" : "Send feedback"}
      </button>
      <p role="status">{state}</p>
    </form>
  );
}
