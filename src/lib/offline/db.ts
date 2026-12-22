import Dexie, { type EntityTable } from "dexie";
import type { LocalMetadataEntry, OutboxOperation } from "./types";

const DB_PREFIX = "serencana_v1_";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requireUuid(value: string, name: string): string {
  if (!UUID_PATTERN.test(value)) {
    throw new Error(`${name} must be a valid UUID.`);
  }
  return value.toLowerCase();
}

/**
 * Normalizes an account identifier into a safe IndexedDB database name.
 * Never shares a single database across different authenticated accounts.
 */
export function getAccountDbName(accountId: string): string {
  return `${DB_PREFIX}${requireUuid(accountId, "Account ID")}`;
}

export function isIndexedDbAvailable(): boolean {
  return (
    typeof window !== "undefined" && typeof window.indexedDB !== "undefined"
  );
}

export class SerencanaLocalDb extends Dexie {
  metadata!: EntityTable<LocalMetadataEntry, "key">;
  blobs!: EntityTable<
    { operationId: string; workspaceId: string; file: Blob },
    "operationId"
  >;
  outbox!: EntityTable<OutboxOperation, "operationId">;

  constructor(accountId: string) {
    super(getAccountDbName(accountId));
    this.version(1).stores({
      metadata: "key, updatedAt",
      outbox:
        "operationId, accountId, workspaceId, status, createdAt, [workspaceId+status]",
    });
    this.version(2).stores({ blobs: "operationId,workspaceId" });
  }
}

const dbInstances = new Map<string, SerencanaLocalDb>();

/** Closes an account handle while retaining its durable database for recovery. */
export function closeAccountLocalDb(accountId: string): void {
  const dbName = getAccountDbName(accountId);
  const existing = dbInstances.get(dbName);
  if (existing) {
    existing.close();
    dbInstances.delete(dbName);
  }
}

/**
 * Returns an account-scoped Dexie instance, or null when running on the server
 * or in a browser environment without IndexedDB support.
 */
export function getAccountLocalDb(accountId: string): SerencanaLocalDb | null {
  if (!isIndexedDbAvailable()) {
    return null;
  }

  const dbName = getAccountDbName(accountId);
  let instance = dbInstances.get(dbName);
  if (!instance) {
    instance = new SerencanaLocalDb(accountId);
    dbInstances.set(dbName, instance);
  }
  return instance;
}

/**
 * Closes and deletes all IndexedDB data for the specified account.
 * Used during logout or account switching after explicit pending-work handling.
 */
export async function purgeAccountLocalDb(accountId: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    return;
  }

  const dbName = getAccountDbName(accountId);
  closeAccountLocalDb(accountId);
  await Dexie.delete(dbName);
}
