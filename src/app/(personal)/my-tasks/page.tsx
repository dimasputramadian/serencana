import Link from "next/link";
import { requireAccount } from "@/features/auth/server";
import { copy, priorities } from "@/features/boards/model";
import { getRequestLocale } from "@/lib/i18n/server";
import { Failure } from "@/features/workspaces/forms";
type Mine = {
  id: string;
  title: string;
  workspace: string;
  workspaceId: string;
  board: string;
  boardId: string;
  due: string | null;
  priority: number;
  status: string;
};

export default async function Page() {
  const { supabase } = await requireAccount("/my-tasks");
  const locale = await getRequestLocale();
  const t = copy(locale);
  const [{ data, error }, subs] = await Promise.all([
    supabase.rpc("my_board_tasks"),
    supabase.from("my_subtasks").select("*").order("due_date"),
  ]);
  if (error || subs.error) return <Failure />;
  const tasks: Mine[] = data;
  return (
    <main>
      <h1 className="mb-6 font-serif text-4xl">{t("my")}</h1>
      {!tasks.length && !subs.data?.length && <p>{t("none")}</p>}
      {!!subs.data?.length && (
        <section className="mb-6">
          <h2 className="text-xl">
            {locale === "id" ? "Subtugas" : "Subtasks"}
          </h2>
          {subs.data.map((s) => (
            <Link
              key={s.id}
              className="block py-3 text-primary"
              href={
                "/w/" +
                s.workspace_id +
                "/boards/" +
                s.board_id +
                "?task=" +
                s.task_id
              }
            >
              {s.title} · {s.task_title} {s.due_date}
            </Link>
          ))}
        </section>
      )}
      {tasks.map((m) => (
        <Link
          key={m.id}
          href={
            "/w/" + m.workspaceId + "/boards/" + m.boardId + "?task=" + m.id
          }
          className="block border-t border-border py-4 hover:bg-surface"
        >
          <p className="text-sm text-primary">
            {m.workspace} / {m.board} · {m.status}
          </p>
          <strong>{m.title}</strong>
          <p className="text-sm text-secondary-foreground">
            {t(priorities[m.priority]!)}{" "}
            {m.due && " · " + t("due") + " " + m.due}
          </p>
        </Link>
      ))}
    </main>
  );
}
