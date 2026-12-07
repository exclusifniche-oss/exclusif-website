import type { MetadataRoute } from "next";
import { SITE } from "@/constants/site";
import { resolveSiteName } from "@/lib/site-name";
import { contentService } from "@/services/content/content.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const settings = await contentService.getSettingsBundle();
  const name = resolveSiteName(settings);

  return {
    name,
    short_name: name.length > 12 ? name.slice(0, 12).trim() : name,
    description: settings.brand.tagline.trim() || SITE.description,
    id: "/",
    scope: "/",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: brand.ivory,
    theme_color: brand.ink,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
