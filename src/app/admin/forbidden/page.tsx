import type { Metadata } from "next";
import { AdminForbiddenScreen } from "@/components/admin/AdminForbiddenScreen";
import { APP_NAME } from "@/lib/tokens";

export const metadata: Metadata = {
  title: `Access denied · ${APP_NAME}`,
};

export default function AdminForbiddenPage() {
  return <AdminForbiddenScreen />;
}
