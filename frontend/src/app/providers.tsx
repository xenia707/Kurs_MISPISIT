import { MutationCache, QueryClient, QueryClientProvider, type Mutation } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { toast, Toaster } from "sonner";
import { router } from "@/app/router";

const mutationCache = new MutationCache({
  onSuccess: (
    _data: unknown,
    _variables: unknown,
    _context: unknown,
    mutation: Mutation<unknown, unknown, unknown, unknown>,
  ) => {
    const msg = mutation.meta?.toastSuccess;
    if (typeof msg === "string" && msg.length > 0) {
      toast.success(msg);
    }
  },
  onError: (
    error: unknown,
    _variables: unknown,
    _context: unknown,
    mutation: Mutation<unknown, unknown, unknown, unknown>,
  ) => {
    const meta = mutation.meta as { silent?: boolean } | undefined;
    if (meta?.silent) return;
    const text = error instanceof Error ? error.message : String(error);
    toast.error(text || "Ошибка запроса");
  },
});

/** Экспорт для сброса кэша при принудительном выходе по 401 в {@link configureApiSessionInvalidHandler}. */
export const queryClient = new QueryClient({
  mutationCache,
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppProviders() {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster richColors closeButton position="top-center" duration={4000} />
      </QueryClientProvider>
    </StrictMode>
  );
}
