import { safeNext } from "./validation";

/** Short-lived, non-sensitive cookie used to carry an intended local path through email confirmation. */
export const AUTH_NEXT_COOKIE = "serencana_auth_next";

/** Decodes the cookie value set by the registration form without trusting it. */
export function decodeAuthNext(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Keeps a requested local destination across email confirmation. New accounts
 * must finish onboarding first, so the destination is attached to the
 * onboarding route instead of bypassing it.
 */
export function onboardingDestination(value: string | null | undefined): string {
  if (!value) return "/onboarding";
  const safe = safeNext(value);
  if (safe === "/dashboard" || safe === "/onboarding" || safe.startsWith("/onboarding?")) return "/onboarding";
  return `/onboarding?next=${encodeURIComponent(safe)}`;
}
