import { VerifySignUpScreen } from "@/components/auth/VerifySignUpScreen";

export default async function VerifySignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string }>;
}) {
  const { email, next } = await searchParams;
  return <VerifySignUpScreen email={email ?? ""} next={next} />;
}
