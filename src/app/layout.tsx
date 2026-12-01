import type { Metadata, Viewport } from "next";
import { Inter, Fraunces } from "next/font/google";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ToastProvider";
import { config } from "@/lib/config";
import "./globals.css";
import "../../styles/customer.css";
import "../../styles/staff.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${config.restaurantName} · Order, track & pick up`,
    template: `%s · ${config.restaurantName}`,
  },
  description:
    "Scan, order and follow your meal live. Pick it up from the Self-Service Corner the moment it's ready.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF8F5",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
