import type { Metadata } from "next";
import LoginPage from "@/features/staff/LoginPage";

export const metadata: Metadata = { title: "Staff sign-in" };

export default function StaffLoginRoute() {
  return <LoginPage />;
}
