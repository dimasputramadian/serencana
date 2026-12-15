import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleContext } from "@/lib/i18n/context";
import { LogoutButton } from "@/features/auth/account-controls";
import { enqueueOutboxOperation, listPendingOutboxOperations } from "@/lib/offline/outbox";
import { purgeAccountLocalDb } from "@/lib/offline/db";

const { signOut, replace } = vi.hoisted(() => ({ signOut: vi.fn(async () => ({ error: null })), replace: vi.fn() }));
vi.mock("@/lib/supabase/browser", () => ({ createSupabaseBrowserClient: () => ({ auth: { signOut } }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: vi.fn() }) }));

describe("logout with pending outbox", () => {
  const accountId = "00000000-0000-4000-8000-000000000011";
  afterEach(async () => { await purgeAccountLocalDb(accountId); vi.clearAllMocks(); });
  it("requires an explicit choice and preserves queued work when kept", async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    await enqueueOutboxOperation({
      accountId, workspaceId: "00000000-0000-4000-8000-000000000012",
      operationId: "00000000-0000-4000-8000-000000000013",
      entityType: "task", entityId: "00000000-0000-4000-8000-000000000014",
      action: "create", payload: { title: "Pending work" },
    });
    render(<LocaleContext.Provider value="id"><QueryClientProvider client={new QueryClient()}><LogoutButton accountId={accountId} /></QueryClientProvider></LocaleContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
    await screen.findByRole("dialog");
    expect(signOut).not.toHaveBeenCalled();
    expect(await listPendingOutboxOperations(accountId)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Simpan dan keluar" }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(await listPendingOutboxOperations(accountId)).toHaveLength(1);
    expect(replace).toHaveBeenCalledWith("/login");
  });
});
