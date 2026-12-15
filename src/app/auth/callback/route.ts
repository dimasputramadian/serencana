import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/features/auth/validation";
import { AUTH_NEXT_COOKIE, decodeAuthNext } from "@/features/auth/redirect";

export async function GET(request: NextRequest) {
  const requestedNext = request.nextUrl.searchParams.get("next") ?? decodeAuthNext(request.cookies.get(AUTH_NEXT_COOKIE)?.value);
  const next = safeNext(requestedNext);
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createSupabaseServerClient();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(new URL(`/auth/settle?next=${encodeURIComponent(next)}`, request.url));
      response.cookies.delete({ name: AUTH_NEXT_COOKIE, path: "/" });
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
  }
  const response = NextResponse.redirect(new URL("/login?error=callback", request.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
