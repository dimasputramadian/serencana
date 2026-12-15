"use client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { closeAccountLocalDb } from "@/lib/offline/db";

export function AccountSessionBridge() {
  const query = useQueryClient();
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let currentId: string | null = null;
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => { if (alive) currentId = data.user?.id ?? null; });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      const nextId = session?.user.id ?? null;
      if (currentId !== nextId) {
        if (currentId) closeAccountLocalDb(currentId);
        query.clear();
        currentId = nextId;
      }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [query]);
  return null;
}
