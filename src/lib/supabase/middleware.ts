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

  const {data}=await supabase.auth.getClaims();
  const actor=data?.claims?.sub;
  if(actor!==request.cookies.get("serencana_offline_actor")?.value){
    if(actor)response.cookies.set("serencana_offline_actor",actor,{path:"/",sameSite:"lax",secure:request.nextUrl.protocol==="https:",maxAge:604800});
    else response.cookies.delete("serencana_offline_actor");
  }
  if (request.nextUrl.pathname.startsWith("/join/") || request.nextUrl.searchParams.has("next")) response.headers.set("Referrer-Policy", "no-referrer");
  if (/^\/(dashboard|w|join|profile|my-tasks|inbox|settings|admin|onboarding|login|register|auth|api\/account|reset-password)(\/|$)/.test(request.nextUrl.pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}
