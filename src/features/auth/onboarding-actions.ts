"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAccount } from "./server";
import { profileSchema } from "./validation";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
import { z } from "zod";
import { onboardingSteps, type OnboardingStep } from "./onboarding-steps";

export async function advanceOnboarding(step: OnboardingStep, form: FormData) {
  const locale = await getRequestLocale();
  const { supabase, user, preferences, profile } = await requireAccount("/onboarding");
  if (profile.onboarding_completed_at) return { error: t(locale, "onboardingFailed") };
  if ((preferences?.onboarding_step || "welcome") !== step) return { error: t(locale, "onboardingFailed") };
  const index = onboardingSteps.indexOf(step);
  if (index < 0) return { error: t(locale, "onboardingFailed") };
  if (step === "profile") {
    const parsed = profileSchema.safeParse({ fullName: form.get("fullName") });
    if (!parsed.success) return { error: t(locale, "profileInvalid") };
    const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", user.id);
    if (error) return { error: t(locale, "profileSaveFailed") };
  }
  if (step === "language") {
    const parsed = z.enum(["id", "en"]).safeParse(form.get("locale"));
    if (!parsed.success) return { error: t(locale, "preferencesInvalid") };
    const { error } = await supabase.from("user_preferences").update({ locale: parsed.data, onboarding_step: "appearance" }).eq("user_id", user.id);
    if (error) return { error: t(locale, "preferencesSaveFailed") };
    (await cookies()).set("serencana_locale", parsed.data, { sameSite: "lax", path: "/", maxAge: 31536000 });
    revalidatePath("/onboarding");
    return { next: "appearance" as OnboardingStep };
  }
  if (step === "appearance") {
    const parsed = z.enum(["light", "dark", "system"]).safeParse(form.get("theme"));
    if (!parsed.success) return { error: t(locale, "preferencesInvalid") };
    const { error } = await supabase.from("user_preferences").update({ theme: parsed.data, onboarding_step: "finish" }).eq("user_id", user.id);
    if (error) return { error: t(locale, "preferencesSaveFailed") };
    (await cookies()).set("serencana_theme", parsed.data, { sameSite: "lax", path: "/", maxAge: 31536000 });
    revalidatePath("/onboarding");
    return { next: "finish" as OnboardingStep };
  }
  if (step === "finish") {
    const { error } = await supabase.from("profiles").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", user.id);
    if (error) return { error: t(locale, "onboardingFailed") };
    revalidatePath("/dashboard");
    return { done: true };
  }
  const next = onboardingSteps[index + 1];
  const { error } = await supabase.from("user_preferences").update({ onboarding_step: next }).eq("user_id", user.id);
  if (error) return { error: t(locale, "onboardingFailed") };
  revalidatePath("/onboarding");
  return { next };
}
