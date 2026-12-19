import { z } from "zod";

export const email = z.email().max(254);
export const password = z.string().min(8).max(128);
export const registerSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email,
  password,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "password_mismatch" });
export const loginSchema = z.object({ email, password: z.string().min(1) });
export const profileSchema = z.object({ fullName: z.string().trim().min(1).max(120) });
export const preferencesSchema = z.object({
  locale: z.enum(["id", "en"]),
  theme: z.enum(["light", "dark", "system"]),
  timezone: z.string().min(1).max(64).refine((value) => {
    try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; }
    catch { return false; }
  }),
});

export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return "/dashboard";
  try {
    const url = new URL(value, "http://local.invalid");
    if (url.origin !== "http://local.invalid" || url.pathname.startsWith("//") || url.pathname.startsWith("/auth/") || url.pathname === "/login") return "/dashboard";
    return url.pathname + url.search + url.hash;
  } catch { return "/dashboard"; }
}
