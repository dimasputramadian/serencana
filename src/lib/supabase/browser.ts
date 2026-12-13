import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Creates a browser-side Supabase client using only NEXT_PUBLIC_* credentials.
 * Returns null in Phase 01 if Supabase environment variables are not configured yet.
 */
export function createSupabaseBrowserClient() {
  const env = getPublicEnv();
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
