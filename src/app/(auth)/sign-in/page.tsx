import { SignInScreen } from "@/components/auth/SignInScreen";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return <SignInScreen next={next} error={error} />;
}
