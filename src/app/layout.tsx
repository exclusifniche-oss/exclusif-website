import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { AppProviders } from "@/providers/app-providers";
import { SITE } from "@/constants/site";
import { BRAND_NAME, HOME_TITLE } from "@/lib/seo";
import { brand } from "@/theme/tokens";

// The variable font (its whole 300-700 range), not four set weights: since
// 2026-12-28 Google Fonts sometimes answers set weights with file links that
// have no ".woff2" ending (about 1 request in 20), and next/font then fails
// the build ("Cannot read properties of null (reading '1')"). A range comes
// as plain .woff2 files (0 in 20). The weights the site uses look the same.
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

// Variable too, for the same reason (set weights failed 1 build in 20).
const jost = Jost({
  subsets: ["latin"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: HOME_TITLE, template: `%s | ${BRAND_NAME}` },
  description: SITE.description,
  openGraph: { locale: SITE.locale, siteName: BRAND_NAME },
  // The icons are files: app/icon.png, app/apple-icon.png and public/favicon.ico.
};

export const viewport: Viewport = {
  themeColor: brand.ink,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jost.variable}`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
