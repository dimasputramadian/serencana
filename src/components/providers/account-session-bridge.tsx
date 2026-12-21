"use client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { closeAccountLocalDb } from "@/lib/offline/db";
import { sync } from "@/features/sync/engine";
import { activeAccount, database, unlockKey } from "@/features/sync/store";

export function AccountSessionBridge() {
  const query = useQueryClient();
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let currentId: string | null = null;
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (alive) currentId = data.user?.id ?? null;
    });
    const catchUp = async () => {
      const actor = activeAccount();
      if (!actor || !navigator.onLine) return;
      const { data } = await supabase.auth.getUser();
      if (!alive || data.user?.id !== actor) return;
      const downloads = await database(actor)
        .metadata.where("key")
        .startsWith("download:")
        .primaryKeys();
      for (const key of downloads) {
        if (!alive || activeAccount() !== actor) return;
        const ws = key.slice(9);
        if (!location.pathname.startsWith("/w/" + ws))
          await sync(supabase, actor, ws);
      }
    };
    const resume = () => void catchUp().catch(() => undefined);
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    resume();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      const nextId = session?.user.id ?? null;
      if (
        typeof window !== "undefined" &&
        (!nextId || localStorage.getItem(unlockKey) !== nextId)
      )
        localStorage.removeItem(unlockKey);
      if (currentId !== nextId) {
        const previous = currentId;
        if (previous) closeAccountLocalDb(previous);
        query.clear();
        currentId = nextId;
        if (
          (previous || !nextId) &&
          (location.pathname.startsWith("/w/") ||
            location.pathname === "/my-tasks" ||
            location.pathname === "/inbox")
        )
          location.reload();
      }
    });
    return () => {
      alive = false;
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      subscription.unsubscribe();
    };
  }, [query]);
  return null;
}
