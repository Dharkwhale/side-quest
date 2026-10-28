import { MagicLinkScreen } from "@/components/auth/MagicLinkScreen";

export default async function MagicLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <MagicLinkScreen next={next} />;
}
