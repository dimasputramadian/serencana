import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Refreshes Supabase auth session cookies on incoming requests when configured.
 * Ready for Phase 02 protected route enforcement without blocking Phase 01 public routes.
 */
export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = getPublicEnv();

  if (!isSupabaseConfigured(env)) {
    return response;
  }

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          if (headers) for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
        },
      },
    },
  );

  await supabase.auth.getClaims();
  if (request.nextUrl.pathname.startsWith("/join/") || request.nextUrl.searchParams.has("next")) response.headers.set("Referrer-Policy", "no-referrer");
  if (/^\/(dashboard|w|join|profile|settings|onboarding|reset-password)(\/|$)/.test(request.nextUrl.pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}
