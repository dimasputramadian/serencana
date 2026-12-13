import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { vi } from "vitest";
import { webcrypto } from "node:crypto";

vi.stubGlobal("crypto", webcrypto);

// Mock `server-only` in unit tests where server helpers are imported
vi.mock("server-only", () => ({}));
