import type { Metadata } from "next";
import { ReviewQueue } from "@/components/admin/ReviewQueue";

export const metadata: Metadata = { title: "Review queue" };

export default function AdminPage() {
  return <ReviewQueue />;
}
