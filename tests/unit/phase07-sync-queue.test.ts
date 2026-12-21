import { it, expect } from "vitest";
import { createSyncQueue } from "@/features/sync/queue";

it("pulls again for changes during synchronization and keeps user actions", async () => {
  const schedule = createSyncQueue();
  const seen: number[] = [];
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const pull = async () => {
    seen.push(1);
  };
  const first = schedule(async () => {
    seen.push(0);
    await wait;
  }, true);
  await Promise.resolve();
  const second = schedule(pull, true);
  expect(schedule(pull, true)).toBe(second);
  const manual = schedule(async () => {
    seen.push(2);
  }, false);
  expect(seen).toEqual([0]);
  release();
  await Promise.all([first, second, manual]);
  expect(seen).toEqual([0, 1, 2]);
  await expect(
    schedule(async () => {
      throw Error("offline");
    }, true),
  ).rejects.toThrow();
  await schedule(pull, true);
  expect(seen).toEqual([0, 1, 2, 1]);
});
