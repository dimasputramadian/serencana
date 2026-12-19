const alphabet =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const limit = BigInt(62) ** BigInt(32) - BigInt(1);

// Mirror phase04_gap. A null result requires the server to redistribute ranks.
export function between(left?: string, right?: string) {
  function decode(s: string) {
    if (!/^[0-9A-Za-z]{32}$/.test(s)) throw Error("Invalid board rank");
    return [...s].reduce(
      (n, c) => n * BigInt(62) + BigInt(alphabet.indexOf(c)),
      BigInt(0),
    );
  }
  const low = left ? decode(left) : BigInt(0),
    high = right ? decode(right) : limit;
  if (high - low <= BigInt(1)) return null;
  let n = (low + high) / BigInt(2),
    out = "";
  for (let i = 0; i < 32; i++) {
    out = alphabet[Number(n % BigInt(62))] + out;
    n /= BigInt(62);
  }
  return out;
}

export function ordered<T extends { id: string; position: string }>(
  a: T,
  b: T,
) {
  return a.position === b.position
    ? a.id < b.id
      ? -1
      : a.id === b.id
        ? 0
        : 1
    : a.position < b.position
      ? -1
      : 1;
}
