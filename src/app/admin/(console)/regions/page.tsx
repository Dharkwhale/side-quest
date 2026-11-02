import type { Metadata } from "next";
import { RegionsScreen } from "@/components/admin/RegionsScreen";

export const metadata: Metadata = { title: "Regions" };

export default function AdminRegionsPage() {
  return <RegionsScreen />;
}
