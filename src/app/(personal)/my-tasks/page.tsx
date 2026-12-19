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
  const t = copy(await getRequestLocale());
  const { data, error } = await supabase.rpc("my_board_tasks");
  if (error) return <Failure />;
  const tasks: Mine[] = data;
  return (
    <main>
      <h1 className="mb-6 font-serif text-4xl">{t("my")}</h1>
      {!tasks.length && <p>{t("none")}</p>}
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
