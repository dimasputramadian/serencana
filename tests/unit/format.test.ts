import { describe, expect, it } from "vitest";
import { formatIdr, serializeSafeInteger } from "@/lib/utils/format";

describe("Money & integer formatting utilities", () => {
  it("formats integer IDR without decimals", () => {
    const formatted = formatIdr(160000, "id");
    expect(formatted).toContain("160.000");
    expect(formatted).not.toContain(",00");
  });

  it("formats BigInt IDR values deterministically", () => {
    const formatted = formatIdr(BigInt("1000000000"), "id");
    expect(formatted).toContain("1.000.000.000");
  });

  it("serializes safe integers and BigInt to string", () => {
    expect(serializeSafeInteger(40000)).toBe("40000");
    expect(serializeSafeInteger(BigInt("9007199254740993"))).toBe(
      "9007199254740993",
    );
  });

  it("throws on unsafe JS number", () => {
    expect(() => serializeSafeInteger(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      RangeError,
    );
  });
});
