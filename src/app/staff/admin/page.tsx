import type { Metadata } from "next";
import AdminConsole from "@/features/staff/AdminConsole";

export const metadata: Metadata = { title: "Admin console" };

export default function AdminPage() {
  return <AdminConsole />;
}
