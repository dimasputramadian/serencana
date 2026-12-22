import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/features/auth/server";
import { getRequestLocale } from "@/lib/i18n/server";
import { Failure } from "@/features/workspaces/forms";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type Overview = {
  accounts: number;
  active30: number;
  workspaces: number;
  files: number;
  storage_bytes: number;
  push_queued: number;
  push_failed: number;
  feedback: { body: string; at: string }[];
  audit: { action: string; target: string; at: string }[];
};
type Account = { id: string; email: string; status: string };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ after?: string }>;
}) {
  const { profile, supabase } = await requireAccount("/admin");
  if (!["admin", "super_admin"].includes(profile.app_role)) notFound();
  const id = (await getRequestLocale()) === "id",
    t = (a: string, b: string) => (id ? a : b);
  const { after } = await searchParams;
  const [overview, accounts, health] = await Promise.all([
    supabase.rpc("platform_overview"),
    supabase.rpc("platform_accounts", {
      before_id: after && /^[a-f0-9-]{36}$/i.test(after) ? after : null,
    }),
    supabase.rpc("platform_allowed"),
  ]);
  if (overview.error || accounts.error || health.error || !health.data)
    return <Failure />;
  const data = overview.data as Overview,
    people = accounts.data as Account[];
  const counts: [string, number][] = [
    [t("Akun", "Accounts"), data.accounts],
    [t("Akun baru · 30 hari", "New accounts · 30 days"), data.active30],
    [t("Ruang kerja", "Workspaces"), data.workspaces],
    [t("Berkas privat", "Private files"), data.files],
    [t("Penyimpanan · byte", "Storage · bytes"), data.storage_bytes],
    [t("Push menunggu", "Push queued"), data.push_queued],
    [t("Push gagal", "Push failed"), data.push_failed],
  ];
  return (
    <main className="grid min-w-0 gap-6">
      <h1 className="font-serif text-4xl">
        {t("Administrasi platform", "Platform administration")}
      </h1>
      <p role="status">
        {t("Database dapat dijangkau.", "Database reachable.")}
      </p>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map(([label, count]) => (
          <div className="rounded-lg border border-border bg-surface p-4" key={label}>
            <dt>{label}</dt>
            <dd className="font-mono text-2xl">
              {Number(count).toLocaleString(id ? "id-ID" : "en")}
            </dd>
          </div>
        ))}
      </dl>
      <section className="grid gap-3">
        <h2 className="font-serif text-2xl">
          {t("Akun pengguna", "User accounts")}
        </h2>
        {people.map((person) => (
          <article
            key={person.id}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-2 [overflow-wrap:anywhere]"
          >
            <span>
              {person.email} ·{" "}
              {person.status === "suspended"
                ? t("Ditangguhkan", "Suspended")
                : t("Aktif", "Active")}
            </span>
            <form
              action={async () => {
                "use server";
                const { supabase: db } = await requireAccount("/admin");
                const { error } = await db.rpc("platform_set_status", {
                  target: person.id,
                  next_status:
                    person.status === "suspended" ? "active" : "suspended",
                });
                if (error) throw Error("Account status could not be updated");
                revalidatePath("/admin");
              }}
            >
              <Button type="submit" variant="secondary">
                {person.status === "suspended"
                  ? t("Pulihkan", "Restore")
                  : t("Tangguhkan", "Suspend")}
              </Button>
            </form>
          </article>
        ))}
        {people.length === 40 && (
          <Link
            className="text-primary"
            href={"/admin?after=" + people.at(-1)?.id}
          >
            {t("Berikutnya", "Next")}
          </Link>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="font-serif text-2xl">{t("Masukan", "Feedback")}</h2>
        {data.feedback.map((f, i) => (
          <article
            key={f.at + i}
            className="rounded border border-border p-3 whitespace-pre-wrap [overflow-wrap:anywhere]"
          >
            {f.body}
          </article>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="font-serif text-2xl">
          {t("Audit platform", "Platform audit")}
        </h2>
        {data.audit.map((a, i) => (
          <p key={a.at + i} className="[overflow-wrap:anywhere]">
            {new Date(a.at).toLocaleString(id ? "id-ID" : "en", {
              timeZone: "UTC",
            })}{" "}
            UTC · {a.action} · {a.target}
          </p>
        ))}
      </section>
    </main>
  );
}
