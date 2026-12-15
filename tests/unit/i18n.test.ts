import { describe, expect, it } from "vitest";
import { messages, normalizeLocale, t } from "@/lib/i18n/messages";

describe("locale foundation", () => {
  it("defaults to Indonesian and accepts only supported locales", () => {
    expect(normalizeLocale(undefined)).toBe("id");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("id");
  });
  it("has matching reviewed message keys", () => {
    expect(Object.keys(messages.id).sort()).toEqual(Object.keys(messages.en).sort());
    for (const locale of ["id", "en"] as const) for (const value of Object.values(messages[locale])) expect(value.trim().length).toBeGreaterThan(0);
    expect(t("en", "login")).toBe("Sign in");
  });
});
