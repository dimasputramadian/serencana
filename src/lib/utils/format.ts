/**
 * Deterministic IDR formatter for integer Rupiah amounts.
 * Never uses floating-point arithmetic for calculations.
 */
export function formatIdr(amount: number | bigint, locale: "id" | "en" = "id"): string {
  const intlLocale = locale === "id" ? "id-ID" : "en-ID";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Safe bigint/number serialization helper for API boundaries.
 */
export function serializeSafeInteger(value: bigint | number): string {
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    throw new RangeError("Monetary integer exceeds Number.MAX_SAFE_INTEGER");
  }
  return value.toString();
}
