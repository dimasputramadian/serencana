import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/features/auth/validation";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/login?error=config", request.url));
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.redirect(new URL("/login?error=account", request.url));
  const { data: preferences } = await supabase.from("user_preferences").select("locale,theme").eq("user_id", user.id).single();
  const locale = preferences?.locale === "en" ? "en" : "id";
  const theme = ["light", "dark", "system"].includes(preferences?.theme ?? "") ? preferences!.theme : "system";
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  // Keep the browser's cookie origin even when Next normalizes the loopback hostname.
  const response = new NextResponse(null, { status: 307, headers: { Location: next } });
  response.cookies.set("serencana_locale", locale, { sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: 31536000 });
  response.cookies.set("serencana_theme", theme, { sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: 31536000 });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
