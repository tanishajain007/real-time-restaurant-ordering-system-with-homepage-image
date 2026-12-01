import type { Metadata } from "next";
import ReceptionConsole from "@/features/staff/ReceptionConsole";

export const metadata: Metadata = { title: "Counter desk" };

export default function ReceptionPage() {
  return <ReceptionConsole />;
}
