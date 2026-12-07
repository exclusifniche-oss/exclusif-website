export const safeRedirectPath = (
  next: string | null | undefined,
  fallback: string,
): string => {
  if (!next) return fallback;
  const value = next.trim();
  if (!isSingleSlashPath(value)) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "https://same-origin.invalid");
    if (url.origin !== "https://same-origin.invalid") return fallback;
    const out = `${url.pathname}${url.search}${url.hash}`;
    return isSingleSlashPath(out) ? out : fallback;
  } catch {
    return fallback;
  }
};

const isSingleSlashPath = (value: string): boolean =>
  /^\/(?![/\\])/.test(value);
