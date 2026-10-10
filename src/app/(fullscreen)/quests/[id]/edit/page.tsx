import type { Metadata } from "next";
import { EditQuestScreen } from "@/components/create/EditQuestScreen";

export const metadata: Metadata = { title: "Edit quest" };

/** The quest loads in the browser (mock API); the server sends the skeleton. */
export default async function EditQuestPage({ params }: PageProps<"/quests/[id]/edit">) {
  const { id } = await params;
  return <EditQuestScreen id={id} />;
}
