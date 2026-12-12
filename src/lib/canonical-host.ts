/**
 * The bare domain is this shop's one address: www.exclusifniche.co.tz
 * redirects to it (301, path and query kept), as Zurie's www does, so search
 * ranking is not split between two copies of the site. The cPanel host has no
 * web-server place for the rule, so the app's middleware applies it.
 *
 * A lookup table, not "strip every www.": add a line per host that should move.
 */
export const CANONICAL_HOST: Record<string, string> = {
  "www.exclusifniche.co.tz": "exclusifniche.co.tz",
};

/** The browser's host: first of a proxy's comma list, lower-case, no port. */
export const requestHost = (raw: string | null | undefined): string =>
  (raw ?? "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");

/** Where a request for this host and path should go instead, or null. */
export const canonicalRedirect = (
  rawHost: string | null | undefined,
  pathAndQuery: string,
): string | null => {
  const canonical = CANONICAL_HOST[requestHost(rawHost)];
  return canonical ? new URL(pathAndQuery, `https://${canonical}`).toString() : null;
};
