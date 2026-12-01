import type { Metadata } from "next";
import ChefConsole from "@/features/staff/ChefConsole";

export const metadata: Metadata = { title: "Kitchen display" };

export default function ChefPage() {
  return <ChefConsole />;
}
