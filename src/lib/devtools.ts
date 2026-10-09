/**
 * Whether dev-only features (the /dev pages, the dev menu) may run.
 *
 * On only when NEXT_PUBLIC_DEV_TOOLS is "true", and always off on Vercel
 * production, so a misconfigured env var can't switch it on there.
 * Never check NODE_ENV for this: Vercel previews build in production mode.
 */
export function resolveDevToolsEnabled(
  flag: string | undefined,
  vercelEnv: string | undefined,
): boolean {
  if (vercelEnv === "production") return false;
  return flag === "true";
}

// Literal process.env reads so Next inlines them into client bundles.
export const devToolsEnabled = resolveDevToolsEnabled(
  process.env.NEXT_PUBLIC_DEV_TOOLS,
  process.env.NEXT_PUBLIC_VERCEL_ENV,
);
