import React, { useState } from "react";
import { receiptCommand, type ReceiptCommand } from "./receipt-queue";
export function ReceiptInput({
  actor,
  ws,
  expense,
  id,
  send,
}: {
  actor: string;
  ws: string;
  expense: string;
  id: boolean;
  send: (cmd: ReceiptCommand, file: Blob) => Promise<void>;
}) {
  const [state, setState] = useState<"ready" | "busy" | "pending" | "error">(
    "ready",
  );
  return (
    <div className="grid gap-2">
      <label>
        {id ? "Antrekan nota (JPG/PNG/PDF)" : "Queue receipt (JPG/PNG/PDF)"}
        <input
          type="file"
          className="block max-w-full"
          disabled={state === "busy"}
          accept="image/jpeg,image/png,application/pdf"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setState("busy");
            try {
              await send(receiptCommand(actor, ws, expense, file), file);
              setState("pending");
            } catch {
              setState("error");
            }
          }}
        />
      </label>
      {state === "pending" && (
        <p role="status">
          {id ? "Nota disimpan untuk sinkronisasi." : "Receipt saved for sync."}
        </p>
      )}
      {state === "error" && (
        <p role="alert">
          {id
            ? "Nota gagal disimpan. Periksa ukuran dan penyimpanan."
            : "Could not queue receipt. Check size and storage."}
        </p>
      )}
    </div>
  );
}
