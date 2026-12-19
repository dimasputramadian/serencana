"use server";
import { requireAccount } from "@/features/auth/server";
import { revalidatePath } from "next/cache";
import type { Command } from "./model";

export async function writeBoard(cmd: Command) {
  const { supabase, user } = await requireAccount();
  if (user.id !== cmd.accountId) return "denied";
  const { error } = await supabase.rpc("board_write", { cmd });
  if (error) {
    switch (error.code) {
      case "40001":
        return "conflict";
      case "42501":
        return "denied";
      case "23503":
        return cmd.action === "column.delete" ? "blocked" : "invalid";
      case "23505":
        return "duplicate";
      default:
        return /^(22|23)/.test(error.code) ? "invalid" : "error";
    }
  }
  revalidatePath("/my-tasks");
  revalidatePath("/w/" + cmd.workspaceId + "/boards/" + cmd.boardId);
  return null;
}
