import type { Metadata } from "next";
import { StopsScreen } from "@/components/admin/StopsScreen";

export const metadata: Metadata = { title: "Stops" };

export default function AdminStopsPage() {
  return <StopsScreen />;
}
