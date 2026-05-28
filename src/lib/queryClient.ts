import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Bluesky's AppView rate-limits aggressively; don't hammer on focus.
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})
