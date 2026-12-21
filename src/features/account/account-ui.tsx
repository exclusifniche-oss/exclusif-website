"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import TextField, { type TextFieldProps } from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { brand, fonts } from "@/theme/tokens";

/** The narrow page every sign-in step sits on. */
export const AuthPage = ({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead?: ReactNode; children: ReactNode }) => (
  <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
    <Box sx={{ maxWidth: 460, mx: "auto" }}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 40, md: 52 }, lineHeight: 1.05 }}>
        {title}
      </Typography>
      {lead ? (
        <Typography component="div" sx={{ mt: 2, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          {lead}
        </Typography>
      ) : null}
      <Box sx={{ mt: { xs: 5, md: 6 } }}>{children}</Box>
    </Box>
  </Frame>
);

const labelled = {
  "& .MuiInputLabel-root": { position: "static", transform: "none", mb: 1 },
  "& legend": { display: "none" },
  "& fieldset": { top: 0 },
} as const;

/** A field with its label above it, as on the contact and bag forms. */
export const Field = ({ label, ...props }: Omit<TextFieldProps, "label"> & { label: string }) => (
  <TextField
    {...props}
    label={
      <Typography variant="eyebrowSm" component="span" sx={{ color: brand.ink }}>
        {label}
      </Typography>
    }
    fullWidth
    sx={{ ...labelled, ...(props.sx as object) }}
    slotProps={{ ...props.slotProps, inputLabel: { shrink: true } }}
  />
);

export const FormNote = ({ tone = "muted", children }: { tone?: "muted" | "error" | "success"; children: ReactNode }) => (
  <Typography
    role={tone === "error" ? "alert" : tone === "success" ? "status" : undefined}
    sx={{ fontSize: 13, lineHeight: 1.6, color: tone === "error" ? brand.error : tone === "success" ? brand.success : brand.muted }}
  >
    {children}
  </Typography>
);

/** A bordered panel on paper, for the account's sections. */
export const Panel = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <Box component="section" sx={{ border: `1px solid ${brand.stone}`, bgcolor: brand.paper, p: { xs: 3, md: 4 } }}>
    <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2, mb: 3 }}>
      <Typography sx={{ fontFamily: fonts.heading, fontSize: { xs: 26, md: 30 }, lineHeight: 1.1 }}>{title}</Typography>
      {aside}
    </Box>
    {children}
  </Box>
);
