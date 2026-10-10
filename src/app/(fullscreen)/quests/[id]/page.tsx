import type { Metadata } from "next";
import { QuestDetailScreen } from "@/components/quest/QuestDetailScreen";

export const metadata: Metadata = { title: "Quest" };

/** The quest loads in the browser (mock API); the server sends the skeleton. */
export default async function QuestPage({ params }: PageProps<"/quests/[id]">) {
  const { id } = await params;
  return <QuestDetailScreen id={id} />;
}
