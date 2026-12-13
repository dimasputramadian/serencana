import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";

describe("Foundation UI components", () => {
  it("renders Button with accessible text and click handler", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Simpan</Button>);
    const btn = screen.getByRole("button", { name: "Simpan" });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders Badge and Alert with proper roles", () => {
    render(
      <div>
        <Badge variant="gold">Tahap 01</Badge>
        <Alert variant="info">
          <AlertTitle>Info</AlertTitle>
          <AlertDescription>Status fondasi aktif</AlertDescription>
        </Alert>
      </div>,
    );
    expect(screen.getByText("Tahap 01")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Status fondasi aktif");
  });

  it("renders EmptyState and ErrorState with retry callback", () => {
    const onRetry = vi.fn();
    render(
      <div>
        <EmptyState title="Belum ada data" description="Buat data baru." />
        <ErrorState onRetry={onRetry} />
      </div>,
    );
    expect(screen.getByText("Belum ada data")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
