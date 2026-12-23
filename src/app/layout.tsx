import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Council of Suburban Dads",
  description:
    "Hank, Dale, and Bill write the dad jokes. Bobby decides who gets the floor. A very unnecessary council meeting.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#f5f3eb" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
