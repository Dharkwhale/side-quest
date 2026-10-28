import { MagicLinkVerifyScreen } from "@/components/auth/MagicLinkVerifyScreen";

export default async function MagicLinkVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; redirect?: string }>;
}) {
  const { token, redirect } = await searchParams;
  return <MagicLinkVerifyScreen token={token} redirect={redirect} />;
}
