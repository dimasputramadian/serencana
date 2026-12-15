export const MAX_AVATAR_BYTES = 2_097_152;
export type AvatarExtension = "jpg" | "png" | "webp";
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

export function detectAvatarExtension(bytes: Uint8Array, claimedMime: string): AvatarExtension | null {
  let extension: AvatarExtension | null = null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) extension = "jpg";
  else if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a) extension = "png";
  else if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") extension = "webp";
  return extension && claimedMime === MIME[extension] ? extension : null;
}

export function avatarMime(extension: AvatarExtension) { return MIME[extension]; }
