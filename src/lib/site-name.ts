import { SITE } from "@/constants/site";
import type { ResolvedSettings } from "@/services/content/content.service";

export const resolveSiteName = (settings: Pick<ResolvedSettings, "brand"> | undefined): string =>
  settings?.brand.siteName.trim() || SITE.displayName;
