"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { SessionProvider } from "@/lib/session";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: false } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              border: "1px solid var(--ink)",
              borderRadius: "0",
              boxShadow: "0 14px 28px -10px rgb(0 0 0 / 0.35)",
              background: "var(--card)",
              color: "var(--ink)",
              fontWeight: 700,
            },
          }}
        />
      </SessionProvider>
    </QueryClientProvider>
  );
}
