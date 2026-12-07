import type { Metadata } from "next";
import { SITE } from "@/constants/site";
import { resolveSiteName } from "@/lib/site-name";
import { contentService } from "@/services/content/content.service";
import { getRequestOrigin } from "@/lib/site-origin";

type SeoArgs = {
  title?: string;
  description?: string;
  path?: string;
  image?: string | null;
  noIndex?: boolean;
};

export const buildMetadata = async ({
  title,
  description,
  path = "/",
  image,
  noIndex,
}: SeoArgs): Promise<Metadata> => {
  const [origin, settings] = await Promise.all([
    getRequestOrigin(),
    contentService.getSettingsBundle(),
  ]);
  const siteName = resolveSiteName(settings);
  const resolvedDescription = description || settings.brand.tagline || SITE.description;
  const url = new URL(path, origin).toString();
  const ogImage = new URL(image || settings.homepage.heroImageUrl || SITE.ogImage, origin).toString();

  return {
    ...(title ? { title } : {}),
    description: resolvedDescription,
    alternates: { canonical: url },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: title ?? siteName,
      description: resolvedDescription,
      url,
      siteName,
      locale: SITE.locale,
      type: "website",
      images: [{ url: ogImage, alt: siteName }],
    },
    twitter: {
      card: "summary_large_image",
      title: title ?? siteName,
      description: resolvedDescription,
      images: [ogImage],
    },
  };
};
