/**
 * Exclusif design tokens — the single source of colour, type and motion.
 * Taken from the approved Base44 prototype (exclusif-scent-edit.base44.app).
 * Components reach these through the MUI theme (`brand.ink`, `text.secondary`
 * …) or by importing `brand`; never write a hex value in a component.
 *
 * Contrast (WCAG AA, checked on ivory #F6F2EC): ink 17.6:1, muted 6.4:1,
 * cognac 5.3:1. cognac-light is for ink backgrounds only (7.5:1 there).
 */
export const brand = {
  ink: "#14110F",
  ivory: "#F6F2EC",
  paper: "#FFFFFF",
  stone: "#DDD5CA",
  muted: "#5E5750",
  cognac: "#8A5A2B",
  cognacLight: "#C89B6D",
  success: "#2F6B3F",
  error: "#A3322A",
} as const;

/** Translucent variants used by overlays, hairlines on dark bands, etc. */
export const alpha = {
  ivory90: "rgba(246, 242, 236, 0.9)",
  ivory80: "rgba(246, 242, 236, 0.8)",
  ivory70: "rgba(246, 242, 236, 0.7)",
  ivory50: "rgba(246, 242, 236, 0.5)",
  ivory30: "rgba(246, 242, 236, 0.3)",
  ivory15: "rgba(246, 242, 236, 0.15)",
  ink80: "rgba(20, 17, 15, 0.8)",
  ink45: "rgba(20, 17, 15, 0.45)",
  ink25: "rgba(20, 17, 15, 0.25)",
  stone70: "rgba(221, 213, 202, 0.7)",
} as const;

export const fonts = {
  heading: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
  body: 'var(--font-jost), "Jost", system-ui, sans-serif',
} as const;

/** The prototype's one easing curve (cubic-bezier(.22,1,.36,1)). */
export const ease = [0.22, 1, 0.36, 1] as const;
export const easeCss = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Page frame: 1440px max, 20px gutter on phones, 32px from md. */
export const frame = {
  maxWidth: 1440,
  gutter: { xs: 2.5, md: 4 },
} as const;
