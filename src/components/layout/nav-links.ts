export const PRIMARY_NAV = [
  { label: "Shop", href: "/shop" },
  { label: "Houses", href: "/houses" },
  { label: "New In", href: "/shop?collection=new" },
  { label: "Bestsellers", href: "/shop?collection=bestsellers" },
  { label: "Authenticity", href: "/authenticity" },
] as const;

/**
 * Shop by the scent's character, one tap from the menu (the owner,
 * 2026-12-21: the gender filter was three taps deep on a phone). The owner's
 * words and the filter's order (genderLabel, 2026-12-13); the URL's words are
 * the ones query.ts reads (men / women / unisex). Unisex also shows under both.
 */
export const GENDER_NAV = [
  { label: "Unisex", href: "/shop?gender=unisex" },
  { label: "Feminine", href: "/shop?gender=women" },
  { label: "Masculine", href: "/shop?gender=men" },
] as const;

export const FOOTER_NAV = [
  {
    title: "Shop",
    links: [
      { label: "All fragrances", href: "/shop" },
      ...GENDER_NAV,
      { label: "Houses", href: "/houses" },
      { label: "New In", href: "/shop?collection=new" },
      { label: "Bestsellers", href: "/shop?collection=bestsellers" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Delivery", href: "/policies#delivery" },
      { label: "Returns", href: "/policies#returns" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Our story", href: "/about" },
      { label: "Authenticity", href: "/authenticity" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
] as const;

/** Is this nav item the page being shown? Query strings count (New In ≠ Shop). */
export const isActiveNav = (href: string, pathname: string, search: string) => {
  const [path, query = ""] = href.split("?");
  if (path !== pathname) return pathname.startsWith(`${path}/`) && path !== "/shop";
  const current = new URLSearchParams(search);
  const wanted = new URLSearchParams(query);
  if (wanted.size === 0) return !current.get("collection");
  return [...wanted.entries()].every(([k, v]) => current.get(k) === v);
};
