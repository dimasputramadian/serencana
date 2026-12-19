import { describe, expect, it } from "vitest";
import { decodeAuthNext, onboardingDestination } from "@/features/auth/redirect";

describe("Phase 02 auth continuation", () => {
  it("decodes only valid cookie values", () => {
    expect(decodeAuthNext(encodeURIComponent("/join/token-123"))).toBe("/join/token-123");
    expect(decodeAuthNext("%E0%A4%A")).toBeNull();
    expect(decodeAuthNext(null)).toBeNull();
  });

  it("keeps invite destinations behind onboarding and drops unsafe paths", () => {
    expect(onboardingDestination(null)).toBe("/onboarding");
    expect(onboardingDestination("/dashboard")).toBe("/onboarding");
    expect(onboardingDestination("/onboarding?next=%2Fjoin%2Ftoken-123")).toBe("/onboarding");
    expect(onboardingDestination("/join/token-123")).toBe("/onboarding?next=%2Fjoin%2Ftoken-123");
    expect(onboardingDestination("/profile?tab=photo")).toBe("/onboarding?next=%2Fprofile%3Ftab%3Dphoto");
    expect(onboardingDestination("https://evil.example")).toBe("/onboarding");
    expect(onboardingDestination("//evil.example")).toBe("/onboarding");
    expect(onboardingDestination("/folder/..//evil.example")).toBe("/onboarding");
  });
});
