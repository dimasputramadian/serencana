import Link from "next/link";
import { requireAccount } from "../auth/server";
import { getRequestLocale } from "@/lib/i18n/server";
import { Failure } from "../workspaces/forms";
import { Button } from "@/components/ui/button";
import { revalidatePath } from "next/cache";
const kinds: Record<string, [string, string]> = {
  deadline:["Pengingat tenggat","Deadline reminder"],
  assigned: ["Tugas baru", "Assignment"],
  mention: ["Sebutan", "Mention"],
  reply: ["Balasan", "Reply"],
  "check.add": ["Subtugas baru", "Subtask added"],
  "check.toggle": ["Status subtugas berubah", "Subtask updated"],
  "check.remove": ["Subtugas dihapus", "Subtask removed"],
  "comment.add": ["Komentar baru", "New comment"],
  "file.add": ["Lampiran baru", "File added"],
  "logistics.create":["Barang ditambahkan","Item added"],"logistics.edit":["Barang diubah","Item updated"],"logistics.delete":["Barang dihapus","Item deleted"],
 "task.create": ["Tugas dibuat", "Task created"],
  "task.edit": ["Tugas disunting", "Task edited"],
  "task.move": ["Tugas dipindah", "Task moved"],
  "task.archive": ["Tugas diarsipkan", "Task archived"],
  "task.restore": ["Tugas dipulihkan", "Task restored"],
  "task.delete": ["Tugas dihapus", "Task deleted"],
};
export async function Feed({ workspace }: { workspace?: string }) {
  const { supabase } = await requireAccount(
    workspace ? "/w/" + workspace : "/inbox",
  );
  const locale = await getRequestLocale(),
    id = locale === "id";
  const q = workspace
    ? supabase
        .from("activity_logs")
        .select("id,actor_id,workspace_id,task_id,action,created_at")
        .eq("workspace_id", workspace)
    : supabase
        .from("notifications")
        .select("id,workspace_id,task_id,kind,created_at,read_at");
  const [result, roster] = await Promise.all([
    q.order("created_at", { ascending: false }).limit(75),
    workspace
      ? supabase.rpc("workspace_roster", { p_workspace_id: workspace })
      : null,
  ]);
  const rows = (result.data ?? []) as {
    id: string;
    actor_id?: string;
    workspace_id: string;
    task_id: string | null;
    kind?: string;
    action?: string;
    created_at: string;
    read_at?: string;
  }[];
  const taskIds = rows.flatMap((r) => (r.task_id ? [r.task_id] : []));
  const tasks = taskIds.length
    ? await supabase.from("tasks").select("id,title,board_id").in("id", taskIds)
    : null;
  if (result.error || tasks?.error) return <Failure />;
  const names = new Map<string, string>(
    (roster?.data ?? []).map((m: { id: string; full_name: string }) => [
      m.id,
      m.full_name,
    ]),
  );
  return (
    <section className="grid gap-3">
      <h2 className="font-serif text-2xl">
        {workspace
          ? id
            ? "Aktivitas terbaru"
            : "Recent activity"
          : id
            ? "Notifikasi"
            : "Inbox"}
      </h2>
      {!rows.length && <p>{id ? "Belum ada pembaruan." : "No updates yet."}</p>}
      {rows.map((r) => {
        const task = tasks?.data?.find((x) => x.id === r.task_id);
        const title =
          kinds[r.kind ?? r.action ?? ""]?.[id ? 0 : 1] ??
          (id ? "Papan diperbarui" : "Board updated");
        return (
          <article key={r.id} className="border-t border-border py-3">
            <p>
              {r.actor_id && (names.get(r.actor_id) || r.actor_id.slice(0, 8))}{" "}
              {title} ·{" "}
              {new Date(r.created_at).toLocaleString(locale, {
                timeZone: "UTC",
              })}{" "}
              UTC
            </p>
            {task && (
              <Link
                className="text-primary"
                href={
                  "/w/" +
                  r.workspace_id +
                  "/boards/" +
                  task.board_id +
                  "?task=" +
                  task.id
                }
              >
                {task.title}
              </Link>
            )}
            {!workspace && !r.read_at && (
              <form
                action={async () => {
                  "use server";
                  const { supabase: client } = await requireAccount("/inbox");
                  const { error } = await client
                    .from("notifications")
                    .update({ read_at: new Date().toISOString() })
                    .eq("id", r.id);
                  if (error) throw Error("Inbox");
                  revalidatePath("/inbox");
                }}
              >
                <Button type="submit" variant="secondary">
                  {id ? "Tandai dibaca" : "Mark read"}
                </Button>
              </form>
            )}
          </article>
        );
      })}
    </section>
  );
}
