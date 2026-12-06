import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "@/lib/env";
// Before tikkitte-ui: its own Anton and Space Grotesk faces must come after
// these, as they did when next/font injected them.
import "./fonts.css";
import "tikkitte-ui/styles.css";
import "./globals.css";
import "./site.css";
import FontPreloads from "./FontPreloads";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: "Tikkitte | Find Events in Ghana",
  description: "Discover and buy tickets to events happening in Ghana. No account needed.",
  // Default link preview. Without it iMessage and WhatsApp grab the biggest
  // picture on the page, which on the homepage is an event poster. Not a
  // file-based opengraph-image: that overrides the posters event pages set.
  openGraph: {
    type: 'website',
    images: [{ url: '/images/og-default.png', width: 1200, height: 630, alt: 'Tikkitte' }],
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased tkh-scrollport" data-scroll-behavior="smooth">
      <body className="font-sans min-h-full flex flex-col bg-white text-gray-900">
        <FontPreloads />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
