import { NextResponse } from "next/server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const env = getPublicEnv();
  return NextResponse.json(
    {
      status: "ok",
      service: "serencana",
      phase: "01-foundation",
      supabaseConfigured: isSupabaseConfigured(env),
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
