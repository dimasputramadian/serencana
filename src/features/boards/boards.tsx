import type { SupabaseClient } from "@supabase/supabase-js";
import type { Member, Space, Role } from "@/features/workspaces/model";
import { Failure } from "@/features/workspaces/forms";
import { Kanban } from "./kanban";
import type { Board } from "./model";

type Props = {
  supabase: SupabaseClient;
  actor: string;
  space: Space;
  members: Member[];
  boardId?: string;
  role: Role;
  enabled: boolean;
};
export async function Boards({
  supabase,
  actor,
  space,
  members,
  boardId,
  role,
  enabled,
}: Props) {
  const { data, error } = await supabase
    .from("boards")
    .select("id,name,workspace_id,version")
    .eq("workspace_id", space.id)
    .order("created_at")
    .order("id");
  if (error) return <Failure />;
  const boards: Board[] = data;
  const selected = boardId ?? boards[0]?.id;
  const snapshot = selected
    ? await supabase.rpc("board_snapshot", { ws: space.id, b: selected })
    : null;
  if (snapshot?.error || (selected && !snapshot?.data))
    return <Failure denied={!snapshot?.error} />;
  return (
    <Kanban
      actor={actor}
      workspaceId={space.id}
      members={members}
      boards={boards}
      enabled={enabled}
      initial={snapshot?.data ?? null}
      role={space.archived_at ? "viewer" : role}
    />
  );
}
