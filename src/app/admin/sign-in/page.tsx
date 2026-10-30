import type { Metadata } from "next";
import { AdminSignInScreen } from "@/components/admin/AdminSignInScreen";
import { APP_NAME } from "@/lib/tokens";

export const metadata: Metadata = {
  title: `Admin sign in · ${APP_NAME}`,
};

export default async function AdminSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <AdminSignInScreen error={error ?? null} />;
}
