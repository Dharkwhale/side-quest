import type { Metadata } from "next";
import { AreasScreen } from "@/components/admin/AreasScreen";

export const metadata: Metadata = { title: "Areas" };

export default function AdminAreasPage() {
  return <AreasScreen />;
}
