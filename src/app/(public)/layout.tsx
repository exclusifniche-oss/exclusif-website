import Box from "@mui/material/Box";
import { Analytics } from "@/components/analytics";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { BagDrawer } from "@/components/layout/bag-drawer";
import { FloatingWhatsApp } from "@/components/layout/floating-whatsapp";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SearchOverlay } from "@/components/layout/search-overlay";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Toaster } from "@/components/layout/toaster";
import { JsonLd } from "@/components/json-ld";
import { hasTracking } from "@/lib/env";
import { getRequestOrigin } from "@/lib/site-origin";
import { siteGraph } from "@/lib/structured-data";
import { SettingsProvider } from "@/providers/settings-provider";
import { contentService } from "@/services/content/content.service";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, origin] = await Promise.all([contentService.getSettingsBundle(), getRequestOrigin()]);

  return (
    <SettingsProvider settings={settings}>
      <JsonLd data={siteGraph(settings, origin)} />
      <Box
        component="a"
        href="#main"
        sx={{
          position: "absolute",
          left: -9999,
          "&:focus": { left: 16, top: 16, zIndex: 100, bgcolor: "background.paper", p: 1.5 },
        }}
      >
        Skip to content
      </Box>
      <AnnouncementBar items={["Authentic niche fragrances", "Delivery across Tanzania"]} narrow="Delivery across Tanzania" />
      <SiteHeader />
      <Box component="main" id="main" sx={{ minHeight: "60vh" }}>
        {children}
      </Box>
      <SiteFooter cookieSettings={hasTracking} />
      <BagDrawer />
      <SearchOverlay />
      <MobileMenu />
      <FloatingWhatsApp />
      <Toaster />
      <Analytics />
    </SettingsProvider>
  );
}
