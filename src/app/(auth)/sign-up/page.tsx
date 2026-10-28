import { SignUpScreen } from "@/components/auth/SignUpScreen";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <SignUpScreen next={next} />;
}
