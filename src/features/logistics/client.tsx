"use client";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useWorkspaceSync } from "../sync/provider";
import type { Download } from "../sync/projection";
import { useOnline } from "../workspaces/forms";
import { Checklist } from "./list";
export function LogisticsView({
  initial,
  actor,
}: {
  initial: Download;
  actor: string;
}) {
  const sync = useWorkspaceSync(),
    router = useRouter(),
    online = useOnline(),
    id = useI18n().locale === "id";
  const data = sync?.local?.view ?? initial;
  return (
    <Checklist
      data={data}
      id={id}
      actor={actor}
      blocked={!!sync?.blocked || (!online && !sync?.local)}
      send={async (cmd) => {
        if (sync?.local) return sync.queue(cmd);
        const client = createSupabaseBrowserClient();
        if (!client) throw Error();
        const { error } = await client.rpc("logistics_write", { cmd });
        if (error) throw Error(error.code);
        router.refresh();
      }}
    />
  );
}
