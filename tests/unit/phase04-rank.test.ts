import { expect, it } from "vitest";
import { between, ordered } from "@/features/boards/domain/rank";
it("orders inserts around a common neighbor with deterministic ties", () => {
  const middle = between()!;
  const first = between(undefined, middle)!;
  const last = between(middle)!;
  const next = between(first, middle)!;
  expect([middle, last, first, next].sort()).toEqual([
    first,
    next,
    middle,
    last,
  ]);
  expect(
    [
      { id: "b", position: first },
      { id: "a", position: first },
    ].sort(ordered)[0]?.id,
  ).toBe("a");
  expect(between(first, first)).toBeNull();
});
it("requests rebalancing before precision is lost", () => {
  let end = between();
  let count = 0;
  while (end && count < 200) {
    expect(end).toHaveLength(32);
    end = between(undefined, end);
    count++;
  }
  expect(count).toBeGreaterThan(180);
  expect(end).toBeNull();
});
