import { AuthCallbackScreen } from "@/components/auth/AuthCallbackScreen";

export default async function AuthCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; redirect?: string }>;
}) {
  const { token, redirect } = await searchParams;
  return <AuthCallbackScreen token={token} redirect={redirect} />;
}
