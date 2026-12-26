'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Live data: changes made on another device (phone, another browser) appear without a manual reload.
            staleTime: 10 * 1000,
            gcTime: 5 * 60 * 1000,
            retry: 2,
            refetchOnWindowFocus: true,   // coming back to the tab refreshes
            refetchOnReconnect: true,
            refetchInterval: 30 * 1000,   // and every 30 s while the tab is visible (paused in background tabs)
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
