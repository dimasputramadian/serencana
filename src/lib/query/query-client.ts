import { QueryClient } from "@tanstack/react-query";

/**
 * Creates a TanStack QueryClient with conservative defaults for online server cache.
 * Offline snapshots and durable outbox remain owned by Dexie IndexedDB.
 */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (failureCount, error) => {
          if (error instanceof Error && /401|403|404/.test(error.message)) {
            return false;
          }
          return failureCount < 2;
        },
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
