import type { Metadata } from "next";
import { CheckInsScreen } from "@/components/admin/CheckInsScreen";

export const metadata: Metadata = { title: "Check-ins" };

export default function AdminCheckInsPage() {
  return <CheckInsScreen />;
}
