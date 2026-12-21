import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Auth unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user)
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  const [{ data: profile }, { data: preferences }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id,email,full_name,avatar_path,app_role,status,onboarding_completed_at,created_at,updated_at",
      )
      .eq("id", user.id)
      .single(),
    supabase
      .from("user_preferences")
      .select("locale,theme,timezone,sidebar_collapsed,updated_at")
      .eq("user_id", user.id)
      .single(),
  ]);
  const { data: records, error: exportError } =
    await supabase.rpc("account_export");
  if (!profile || !records || exportError)
    return NextResponse.json(
      { error: "Profile unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  return new NextResponse(
    JSON.stringify(
      { exported_at: new Date().toISOString(), profile, preferences, records },
      null,
      2,
    ),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": "attachment; filename=serencana-account.json",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
