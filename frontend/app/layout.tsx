import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LawAbidingAI — Multi-witness case timeline",
    template: "%s · LawAbidingAI",
  },
  description:
    "Turn independent witness testimonies into source-linked, witness-specific visualisations on one approved chronological case timeline.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
