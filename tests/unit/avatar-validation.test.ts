import { describe, expect, it } from "vitest";
import { detectAvatarExtension, MAX_AVATAR_BYTES } from "@/features/auth/avatar-validation";
describe("avatar upload validation", () => {
  it("accepts the allowed image signatures only when MIME agrees", () => {
    expect(detectAvatarExtension(new Uint8Array([0xff, 0xd8, 0xff, 0x00]), "image/jpeg")).toBe("jpg");
    expect(detectAvatarExtension(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), "image/png")).toBe("png");
    expect(detectAvatarExtension(new TextEncoder().encode("RIFF1234WEBP"), "image/webp")).toBe("webp");
    expect(detectAvatarExtension(new Uint8Array([0xff, 0xd8, 0xff]), "image/png")).toBeNull();
    expect(detectAvatarExtension(new TextEncoder().encode("<svg></svg>"), "image/svg+xml")).toBeNull();
    expect(MAX_AVATAR_BYTES).toBe(2_097_152);
  });
});
