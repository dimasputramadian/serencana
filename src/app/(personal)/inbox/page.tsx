import { Feed } from "@/features/collaboration/feed";
import { requireAccount } from "@/features/auth/server";
import { getRequestLocale } from "@/lib/i18n/server";
import { NotificationSettings } from "@/features/notifications/settings";
export default async function Page() {
  const { supabase } = await requireAccount("/inbox");
  const id = (await getRequestLocale()) === "id";
  const [settings, status] = await Promise.all([
    supabase
      .from("notification_settings")
      .select("reminders,push_enabled")
      .maybeSingle(),
    supabase.rpc("my_push_status"),
  ]);
  return (
    <main className="grid gap-5">
      {!settings.error && !status.error && (
        <NotificationSettings
          id={id}
          start={settings.data ?? { reminders: true, push_enabled: false }}
          diagnostics={status.data ?? { devices: 0, sent: 0, failed: 0 }}
        />
      )}
      <Feed />
    </main>
  );
}
