import { ResetPasswordScreen } from "@/components/auth/ResetPasswordScreen";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ResetPasswordScreen token={token ?? ""} />;
}
