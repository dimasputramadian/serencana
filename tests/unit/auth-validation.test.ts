import { describe, expect, it } from "vitest";
import { safeNext, registerSchema, loginSchema, preferencesSchema, profileSchema } from "@/features/auth/validation";

describe("Phase 02 validation", () => {
  it("accepts local destinations and rejects external, protocol-relative and auth loops", () => {
    expect(safeNext("/profile?tab=avatar")).toBe("/profile?tab=avatar");
    for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/auth/callback", "/login", "javascript:alert(1)"]) expect(safeNext(value)).toBe("/dashboard");
  });
  it("validates registration and confirmation", () => {
    expect(registerSchema.safeParse({ fullName: "Dimas", email: "a@example.com", password: "password123", confirmPassword: "password123" }).success).toBe(true);
    expect(registerSchema.safeParse({ fullName: "Dimas", email: "a@example.com", password: "password123", confirmPassword: "different" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(false);
  });
  it("restricts profile and preferences", () => {
    expect(profileSchema.safeParse({ fullName: " " }).success).toBe(false);
    expect(preferencesSchema.safeParse({ locale: "fr", theme: "dark", timezone: "Asia/Jakarta" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ locale: "en", theme: "system", timezone: "Asia/Makassar" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ locale: "en", theme: "system", timezone: "Europe/Amsterdam" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ locale: "en", theme: "system", timezone: "Not/A_Real_Zone" }).success).toBe(false);
  });
});
