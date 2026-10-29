import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Pin the project root so Turbopack ignores a stray package-lock.json in
// C:\Users\pc (outside this repo), which breaks next/font resolution.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    agentUpgrade: "security",
  },
  async redirects() {
    // Temporary (307): / may become a landing page later.
    return [{ source: "/", destination: "/discover", permanent: false }];
  },
  turbopack: {
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
