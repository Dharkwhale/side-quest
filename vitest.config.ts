import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // forks/threads leave the suite runner unset on this Node/Windows setup
    // ("Cannot read properties of undefined (reading 'config')"); vm* pools work.
    pool: "vmThreads",
    // Heavier screen tests need more than 5s under load on Windows.
    testTimeout: 15_000,
    // Tests run as a dev build does, with the mock role cookie honoured.
    // devtoolsOff tests mock @/lib/devtools to cover the production case.
    env: { NEXT_PUBLIC_DEV_TOOLS: "true" },
  },
});
