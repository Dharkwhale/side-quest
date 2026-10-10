import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { ToastProvider } from "@/components/candy/Toast";

/** Renders an admin screen with a fresh query cache and the admin toast. */
export function renderAdmin(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider tone="admin">{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}
