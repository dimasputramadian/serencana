export type SyncStatus =
  | "synced"
  | "pending"
  | "syncing"
  | "conflict"
  | "failed"
  | "rejected"
  | "offline";

export type OutboxOperationStatus =
  | "pending"
  | "syncing"
  | "conflict"
  | "failed"
  | "rejected";

export type OutboxAction = "create" | "update" | "move" | "delete";

export interface OutboxOperation {
  operationId: string;
  accountId: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  action: OutboxAction;
  payloadJson: string;
  payloadHash: string;
  baseVersion: number | null;
  dependsOn: string[];
  status: OutboxOperationStatus;
  attemptCount: number;
  nextRetryAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface LocalMetadataEntry {
  key: string;
  valueJson: string;
  updatedAt: string;
}

export interface ConflictReport {
  operationId: string;
  entityType: string;
  entityId: string;
  localPayloadJson: string;
  serverVersion: number;
  detectedAt: string;
}

export interface SyncLifecycle {
  getStatus(): Promise<SyncStatus>;
  flushOutbox(): Promise<{ flushed: number; conflicts: ConflictReport[] }>;
  purgeAccountData(accountId: string): Promise<void>;
}
