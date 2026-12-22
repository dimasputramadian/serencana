import type { SupabaseClient } from "@supabase/supabase-js";
import type { Command } from "../boards/model";
export type ReceiptCommand = Omit<Command, "action" | "payload"> & {
  action: "receipt.add";
  payload: { expenseId: string; filename: string };
};
export const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};
export function receiptCommand(
  actor: string,
  ws: string,
  expenseId: string,
  file: File,
): ReceiptCommand {
  const ext = extensions[file.type];
  if (!ext || file.size <= 0 || file.size > 3145728)
    throw Error("Invalid file");
  const op = crypto.randomUUID();
  return {
    accountId: actor,
    workspaceId: ws,
    boardId: ws,
    entityId: op,
    operationId: op,
    baseVersion: 0,
    action: "receipt.add",
    payload: { expenseId, filename: op + "-file." + ext },
  };
}
export async function replayReceipt(
  client: SupabaseClient,
  cmd: ReceiptCommand,
  blob: Blob | undefined,
) {
  if (!blob) return { error: { code: "22023" } };
  const {
    workspaceId: ws,
    payload: { expenseId: eid, filename },
  } = cmd;
  const link = () => client.rpc("link_receipt", { ws, eid, filename });
  // A lost response can leave the object uploaded. Reuse that exact path.
  const prior = await link();
  if (!prior.error) return prior;
  const uploaded = await client.storage
    .from("workspace-files")
    .upload(ws + "/expense/" + eid + "/" + filename, blob, {
      upsert: false,
      cacheControl: "0",
    });
  if (uploaded.error) {
    const status =
      "statusCode" in uploaded.error ? String(uploaded.error.statusCode) : "";
    if (!["409", "400"].includes(status))
      return { error: { code: status === "403" ? "42501" : "storage" } };
  }
  return link();
}
