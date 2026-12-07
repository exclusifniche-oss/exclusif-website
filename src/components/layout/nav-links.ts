export const PRIMARY_NAV = [
  { label: "Shop", href: "/shop" },
  { label: "Houses", href: "/houses" },
  { label: "New In", href: "/shop?collection=new" },
  { label: "Bestsellers", href: "/shop?collection=bestsellers" },
  { label: "Authenticity", href: "/authenticity" },
] as const;

export const FOOTER_NAV = [
  {
    title: "Shop",
    links: [
      { label: "All fragrances", href: "/shop" },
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
