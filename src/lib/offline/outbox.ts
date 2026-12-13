import { getAccountLocalDb, requireUuid } from "./db";
import type { OutboxAction, OutboxOperation } from "./types";

/**
 * Serializes operation payloads safely, converting BigInt values to strings
 * so PostgreSQL bigint / IDR amounts never suffer float precision loss.
 */
export function serializeOperationPayload(payload: unknown): string {
  const json = JSON.stringify(payload, (_key, value) => {
    if (typeof value === "bigint") return value.toString();
    if (typeof value === "number" && !Number.isSafeInteger(value)) {
      throw new Error("Operation payload numbers must be safe integers.");
    }
    return value;
  });
  if (json === undefined) {
    throw new Error("Operation payload must be JSON serializable.");
  }
  return json;
}

/**
 * Computes a deterministic SHA-256 hex fingerprint for payload idempotency verification.
 */
export async function computePayloadHash(payloadJson: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle === "undefined") {
    throw new Error("Secure SHA-256 hashing is unavailable; this operation was not queued.");
  }
  const encoded = new TextEncoder().encode(payloadJson);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface EnqueueOperationInput {
  operationId: string;
  accountId: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  action: OutboxAction;
  payload: unknown;
  baseVersion?: number | null;
  dependsOn?: string[];
}

/**
 * Enqueues a durable pending operation into the account-scoped IndexedDB outbox.
 * Operations remain `pending` until acknowledged by the server in Phase 06+.
 */
export async function enqueueOutboxOperation(
  input: EnqueueOperationInput,
): Promise<OutboxOperation> {
  const accountId = requireUuid(input.accountId, "Account ID");
  const workspaceId = requireUuid(input.workspaceId, "Workspace ID");
  const operationId = requireUuid(input.operationId, "Operation ID");
  const entityId = requireUuid(input.entityId, "Entity ID");
  const dependsOn = (input.dependsOn ?? []).map((id) =>
    requireUuid(id, "Dependency operation ID"),
  );
  if (dependsOn.includes(operationId) || new Set(dependsOn).size !== dependsOn.length) {
    throw new Error("Outbox dependencies must be unique and cannot refer to the operation itself.");
  }
  if (input.baseVersion != null && (!Number.isSafeInteger(input.baseVersion) || input.baseVersion < 0)) {
    throw new Error("Base version must be a nonnegative safe integer.");
  }
  if (!input.entityType.trim()) {
    throw new Error("Entity type is required.");
  }
  const db = getAccountLocalDb(input.accountId);
  if (!db) {
    throw new Error("IndexedDB is unavailable in this environment.");
  }

  const payloadJson = serializeOperationPayload(input.payload);
  const payloadHash = await computePayloadHash(payloadJson);

  const record: OutboxOperation = {
    operationId,
    accountId,
    workspaceId,
    entityType: input.entityType,
    entityId,
    action: input.action,
    payloadJson,
    payloadHash,
    baseVersion: input.baseVersion ?? null,
    dependsOn,
    status: "pending",
    attemptCount: 0,
    nextRetryAt: null,
    lastError: null,
    createdAt: new Date().toISOString(),
  };

  await db.outbox.add(record);
  return record;
}

export async function listPendingOutboxOperations(
  accountId: string,
): Promise<OutboxOperation[]> {
  const db = getAccountLocalDb(accountId);
  if (!db) {
    return [];
  }
  return db.outbox.where("status").equals("pending").sortBy("createdAt");
}
