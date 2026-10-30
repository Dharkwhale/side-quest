import type { Metadata } from "next";
import { QuestsScreen } from "@/components/admin/QuestsScreen";

export const metadata: Metadata = { title: "Quests" };

export default function AdminQuestsPage() {
  return <QuestsScreen />;
}
