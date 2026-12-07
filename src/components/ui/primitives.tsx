"use client";

import NextLink from "next/link";
import Box, { type BoxProps } from "@mui/material/Box";
import Typography, { type TypographyProps } from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import type { ComponentProps, ReactNode } from "react";
import { brand, easeCss, frame } from "@/theme/tokens";

/** The page frame: 1440px max, 20px gutter on phones, 32px from md. */
export const Frame = ({ sx, ...rest }: BoxProps) => (
  <Box
    sx={[
      { mx: "auto", width: "100%", maxWidth: frame.maxWidth, px: frame.gutter },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
    {...rest}
  />
);

/** Small uppercase label — "NEW ARRIVALS", house names, field labels. */
export const Eyebrow = ({
  small,
  tone = "cognac",
  sx,
  ...rest
}: TypographyProps & { small?: boolean; tone?: "cognac" | "ink" | "muted" | "light" }) => (
  <Typography
    variant={small ? "eyebrowSm" : "eyebrow"}
    component="p"
    sx={[
      {
        color:
          tone === "cognac"
            ? brand.cognac
            : tone === "muted"
              ? brand.muted
              : tone === "light"
                ? brand.cognacLight
                : brand.ink,
        m: 0,
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
    {...rest}
  />
);

/** A link whose 1px underline draws in from the left on hover (or when active). */
export const UnderlineLink = styled(NextLink, {
  shouldForwardProp: (prop) => prop !== "active",
})<{ active?: boolean }>(({ active }) => ({
  display: "inline-block",
  position: "relative",
  color: "inherit",
  textDecoration: "none",
  "&::after": {
    content: '""',
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -2,
    height: 1,
    background: "currentColor",
    transformOrigin: "left",
    transform: active ? "scaleX(1)" : "scaleX(0)",
    transition: `transform .5s ${easeCss}`,
  },
  "&:hover::after, &:focus-visible::after": { transform: "scaleX(1)" },
}));

/** "ALL NEW IN" style text link: eyebrow type with a resting underline. */
export const ActionLink = ({
  href,
  children,
  tone = "ink",
  ...rest
}: Omit<ComponentProps<typeof NextLink>, "href"> & {
  href: string;
  children: ReactNode;
  tone?: "ink" | "cognac" | "light";
}) => (
  <Box
    component={NextLink}
    href={href}
    sx={{
      typography: "eyebrowSm",
      color: tone === "cognac" ? brand.cognac : tone === "light" ? brand.cognacLight : brand.ink,
      borderBottom: "1px solid",
      borderColor: tone === "light" ? "rgba(246,242,236,0.3)" : "currentColor",
      pb: 0.5,
      display: "inline-flex",
      alignItems: "center",
      gap: 1,
      transition: `color .4s ${easeCss}`,
      "&:hover": { color: tone === "light" ? brand.ivory : brand.cognac },
    }}
    {...rest}
  >
    {children}
  </Box>
);

/** Eyebrow + serif title (+ an optional link on the right). */
export const SectionHeading = ({
  eyebrow,
  title,
  action,
  align = "left",
  as = "h2",
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2" | "h3";
}) => (
  <Box
    sx={{
      display: "flex",
      alignItems: { xs: align === "center" ? "center" : "flex-start", sm: "flex-end" },
      justifyContent: align === "center" ? "center" : "space-between",
      flexDirection: { xs: align === "center" ? "column" : "row", sm: "row" },
      gap: 2,
      textAlign: align,
      mb: { xs: 4, md: 5 },
    }}
  >
    <Box>
      {eyebrow ? <Eyebrow sx={{ mb: 1.5 }}>{eyebrow}</Eyebrow> : null}
      <Typography
        variant="h2"
        component={as}
        sx={{ fontSize: { xs: 28, md: 34 }, lineHeight: 1.15 }}
      >
        {title}
      </Typography>
    </Box>
    {action ? <Box sx={{ flexShrink: 0, pb: 0.5 }}>{action}</Box> : null}
  </Box>
);

/** Page title block used by Shop, Bag, Houses, FAQ… */
export const PageTitle = ({
  eyebrow,
  title,
  aside,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) => (
  <Box sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 4, md: 5 }, borderBottom: `1px solid ${brand.stone}` }}>
    <Box sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 3 }}>
      <Box>
        <Eyebrow sx={{ mb: 2 }}>{eyebrow}</Eyebrow>
        <Typography
          variant="h1"
          sx={{ fontSize: { xs: 42, md: 56 }, lineHeight: 1.03 }}
        >
          {title}
        </Typography>
      </Box>
      {aside ? (
        <Typography sx={{ color: brand.muted, fontSize: 14, pb: 1, flexShrink: 0 }}>{aside}</Typography>
      ) : null}
    </Box>
    {children}
  </Box>
);

export const Wordmark = ({ size = 18, color = brand.ink }: { size?: number | object; color?: string }) => (
  <Box
    component={NextLink}
    href="/"
    aria-label="Exclusif — home"
    sx={{
      fontFamily: "var(--font-cormorant), serif",
      textTransform: "uppercase",
      letterSpacing: "0.34em",
      lineHeight: 1,
      fontSize: size,
      color,
      whiteSpace: "nowrap",
      // the tracking adds space after the last letter; pull it back so the
      // word sits optically centred
      mr: "-0.34em",
    }}
  >
    Exclusif
  </Box>
);
