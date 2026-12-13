import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Creates a request-scoped Supabase server client using SSR auth cookies.
 * Returns null if Supabase environment variables are not configured yet.
 */
export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component where cookie mutation is a no-op.
          }
        },
      },
    },
  );
}
