import type { Metadata } from "next";
import OrderTracker from "@/features/customer/OrderTracker";

export const metadata: Metadata = { title: "Your order · Live status" };

export default function OrderPage() {
  return <OrderTracker />;
}
