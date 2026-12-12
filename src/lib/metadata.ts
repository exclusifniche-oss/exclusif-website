import type { Metadata } from "next";
import { SITE } from "@/constants/site";
import { fitDescription, HOME_TITLE, pageTitle } from "@/lib/seo";
import { resolveSiteName } from "@/lib/site-name";
import { contentService } from "@/services/content/content.service";
import { getRequestOrigin } from "@/lib/site-origin";

type SeoArgs = {
  /** The page's own name ("About"); " | Exclusif Niche" is added. Omit on the home page. */
  title?: string;
  /** A whole title already fitted (a product's), used as it is. */
  fullTitle?: string;
  description?: string;
  path?: string;
  image?: string | null;
  imageAlt?: string;
  /** Keep the page out of search results, and its links too. */
  noIndex?: boolean;
  /** Keep the page out of search results but follow its links (filtered lists). */
  noIndexFollow?: boolean;
};

/** The canonical address: the path alone, never a query string or fragment. */
export const canonicalPath = (path: string): string => path.split(/[?#]/)[0] || "/";

export const buildMetadata = async ({
  title,
  fullTitle,
  description,
  path = "/",
  image,
  imageAlt,
  noIndex,
  noIndexFollow,
}: SeoArgs): Promise<Metadata> => {
  const [origin, settings] = await Promise.all([
    getRequestOrigin(),
    contentService.getSettingsBundle(),
  ]);
  const siteName = resolveSiteName(settings);
  const resolvedTitle = fullTitle ?? (title ? pageTitle(title) : HOME_TITLE);
  const resolvedDescription = fitDescription(description || settings.brand.tagline || SITE.description);
  const url = new URL(canonicalPath(path), origin).toString();
  const ogImage = new URL(image || settings.homepage.heroImageUrl || SITE.ogImage, origin).toString();
  const robots = noIndex
    ? { robots: { index: false, follow: false } }
    : noIndexFollow
      ? { robots: { index: false, follow: true } }
      : {};

  return {
    title: { absolute: resolvedTitle },
    description: resolvedDescription,
    alternates: { canonical: url },
    ...robots,
    openGraph: {
      title: resolvedTitle,
      description: resolvedDescription,
      url,
      siteName,
      locale: SITE.locale,
      type: "website",
      images: [{ url: ogImage, alt: imageAlt ?? siteName }],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedTitle,
      description: resolvedDescription,
      images: [ogImage],
    },
  };
};
