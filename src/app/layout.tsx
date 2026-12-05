import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { BRAND_DESCRIPTION, BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { SITE_URL } from "@/lib/env";
import { JsonLd } from "@/components/seo/JsonLd";
import { PointerFx } from "@/components/ui/fx";
import { Tracking } from "@/components/Tracking";
import { organizationLd, websiteLd } from "@/lib/seo";
import "./globals.css";

// Geist for UI and reading, Bricolage Grotesque for headlines, Geist Mono for code and data.
const sans = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap", axes: ["opsz"] });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

// Google Search Console ownership token (public by design). An env var can override it.
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "Pxlq-XFUJImg0aGEE0j3_nvECW5XPkuFclLK21y_ooE";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND_NAME}: ${BRAND_TAGLINE}`, template: `%s | ${BRAND_NAME}` },
  description: BRAND_DESCRIPTION,
  applicationName: BRAND_NAME,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: BRAND_NAME, url: "/", title: `${BRAND_NAME}: ${BRAND_TAGLINE}`, description: BRAND_DESCRIPTION, images: [{ url: "/opengraph-image", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
  robots: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  verification: {
    google: GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = { themeColor: "#5a36f0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${display.variable} ${mono.variable} font-sans antialiased`}>
        <JsonLd data={[organizationLd, websiteLd]} />
        <PointerFx />
        {children}
        <Tracking />
      </body>
    </html>
  );
}
