import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CandyPlayground } from "@/components/dev/CandyPlayground";
import { devToolsEnabled } from "@/lib/devtools";

export const metadata: Metadata = { title: "Candy playground" };

export default function CandyPlaygroundPage() {
  if (!devToolsEnabled) notFound();
  return <CandyPlayground />;
}
