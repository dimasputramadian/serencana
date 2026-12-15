import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AUTH_NEXT_COOKIE, decodeAuthNext, onboardingDestination } from "@/features/auth/redirect";

export async function GET(request: NextRequest) {
  const token_hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  const supabase = await createSupabaseServerClient();
  if (supabase && token_hash && type === "email") {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      const requestedNext = request.nextUrl.searchParams.get("next") ?? decodeAuthNext(request.cookies.get(AUTH_NEXT_COOKIE)?.value);
      const destination = onboardingDestination(requestedNext);
      const response = NextResponse.redirect(new URL(`/auth/settle?next=${encodeURIComponent(destination)}`, request.url));
      response.cookies.delete({ name: AUTH_NEXT_COOKIE, path: "/" });
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
  }
  const response = NextResponse.redirect(new URL("/verify-email?error=invalid", request.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
