export const onboardingSteps = ["welcome", "profile", "language", "appearance", "finish"] as const;
export type OnboardingStep = typeof onboardingSteps[number];
