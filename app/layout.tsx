import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Roundbook · Workshop inspections",
  description: "Assign, track and close maintenance inspections.",
  applicationName: "Roundbook",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
