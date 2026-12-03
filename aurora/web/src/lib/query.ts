// TanStack Query: caches what the API returns, refetches when the tab gets focus again,
// and lets a change (booking, cancelling...) refresh every list that depends on it.
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // retry network/server hiccups, but not "not allowed" or "not found" answers
      retry: (failures, err) => !(err instanceof ApiError && err.status < 500) && failures < 2,
    },
  },
});
