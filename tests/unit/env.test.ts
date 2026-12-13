import { describe, expect, it } from "vitest";
import { getPublicEnv, getServerEnv, isSupabaseConfigured } from "@/lib/env";

describe("Environment validation", () => {
  it("provides default NEXT_PUBLIC_APP_URL when omitted", () => {
    const env = getPublicEnv({});
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });

  it("throws actionable error for invalid NEXT_PUBLIC_APP_URL", () => {
    expect(() =>
      getPublicEnv({ NEXT_PUBLIC_APP_URL: "not-a-valid-url" }),
    ).toThrow(/Invalid public environment configuration/);
  });

  it("treats placeholder Supabase credentials as unconfigured", () => {
    const env = getPublicEnv({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "your-supabase-anon-key",
    });
    expect(isSupabaseConfigured(env)).toBe(false);
  });

  it("rejects getServerEnv() when window is defined", () => {
    expect(() => getServerEnv({})).toThrow(
      /must never be called in a browser context/,
    );
  });
});
