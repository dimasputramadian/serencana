import { afterEach, describe, expect, it } from "vitest";
import {
  getAccountDbName,
  getAccountLocalDb,
  closeAccountLocalDb,
  purgeAccountLocalDb,
} from "@/lib/offline/db";
import {
  enqueueOutboxOperation,
  listPendingOutboxOperations,
  serializeOperationPayload,
} from "@/lib/offline/outbox";

describe("Account-scoped IndexedDB and Outbox foundation", () => {
  const accountA = "00000000-0000-4000-8000-000000000001";
  const accountB = "00000000-0000-4000-8000-000000000002";
  const workspaceId = "00000000-0000-4000-8000-000000000003";
  const operationId = "00000000-0000-4000-8000-000000000004";
  const entityId = "00000000-0000-4000-8000-000000000005";

  afterEach(async () => {
    await purgeAccountLocalDb(accountA);
    await purgeAccountLocalDb(accountB);
  });

  it("isolates database names per account", () => {
    expect(getAccountDbName(accountA)).toBe(`serencana_v1_${accountA}`);
    expect(getAccountDbName(accountB)).toBe(`serencana_v1_${accountB}`);
    expect(getAccountDbName(accountA)).not.toBe(getAccountDbName(accountB));
    expect(() => getAccountDbName("a/b")).toThrow("valid UUID");
  });

  it("keeps pending work isolated across account handle closure and purges only on explicit request", async () => {
    const opA = await enqueueOutboxOperation({
      operationId,
      accountId: accountA,
      workspaceId,
      entityType: "task",
      entityId,
      action: "create",
      payload: { title: "Sewa tenda", estimatedCostIdr: BigInt(150000) },
      baseVersion: null,
    });

    expect(opA.status).toBe("pending");
    expect(opA.payloadJson).toContain('"150000"');
    expect(opA.payloadHash).toMatch(/^[0-9a-f]{64}$/);

    const listA = await listPendingOutboxOperations(accountA);
    const listB = await listPendingOutboxOperations(accountB);
    expect(listA).toHaveLength(1);
    expect(listB).toHaveLength(0);

    closeAccountLocalDb(accountA);
    expect(await listPendingOutboxOperations(accountA)).toHaveLength(1);

    await purgeAccountLocalDb(accountA);
    const dbAfterPurge = getAccountLocalDb(accountA);
    expect(dbAfterPurge).not.toBeNull();
    const afterPurge = await listPendingOutboxOperations(accountA);
    expect(afterPurge).toHaveLength(0);
  });

  it("serializes BigInt values safely without precision loss", () => {
    const json = serializeOperationPayload({ amount: BigInt("9007199254740999") });
    expect(json).toBe('{"amount":"9007199254740999"}');
    expect(() => serializeOperationPayload({ amount: Number.MAX_SAFE_INTEGER + 1 })).toThrow("safe integers");
  });

  it("rejects invalid tenant and operation identifiers before persistence", async () => {
    await expect(enqueueOutboxOperation({
      operationId,
      accountId: accountA,
      workspaceId: "wrong-workspace",
      entityType: "task",
      entityId,
      action: "create",
      payload: {},
    })).rejects.toThrow("Workspace ID must be a valid UUID");
    expect(await listPendingOutboxOperations(accountA)).toHaveLength(0);
  });
});
