"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { CheckIcon, CopyIcon } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { visuallyHidden } from "@/components/ui/visually-hidden";
import { paymentMethodDetail } from "@/features/payments/pay-first";
import type { PaymentMethod } from "@/types/content";
import { brand, fonts } from "@/theme/tokens";

const CopyNumber = ({ value, provider }: { value: string; provider: string }) => {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <ButtonBase
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("copied");
        } catch {
          setState("failed");
        }
      }}
      sx={{
        flexShrink: 0,
        gap: 0.75,
        py: 1,
        typography: "eyebrowSm",
        color: state === "copied" ? brand.success : brand.muted,
        "&:hover": { color: brand.ink },
      }}
    >
      {state === "copied" ? <CheckIcon size={14} strokeWidth={1.5} aria-hidden /> : <CopyIcon size={14} strokeWidth={1.5} aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select to copy" : "Copy"}</span>
      <Box component="span" sx={visuallyHidden}>
        {provider} number {value}
      </Box>
    </ButtonBase>
  );
};

/** The business's ways to pay (HawiliERP → Settings → Documents), each number one tap to copy. */
export const WaysToPay = ({ methods }: { methods: PaymentMethod[] }) => {
  if (!methods.length) return null;
  return (
    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
      {methods.map((method, index) => {
        const provider = method.provider || (method.kind === "mobile" ? "Mobile money" : "Bank");
        const detail = paymentMethodDetail(method);
        return (
          <Box
            component="li"
            key={`${method.provider}-${method.accountNumber}-${index}`}
            sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, py: 1.75, borderTop: index ? `1px solid ${brand.stone}` : "none" }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Eyebrow small tone="muted">
                {provider}
              </Eyebrow>
              <Typography sx={{ mt: 0.5, fontFamily: fonts.heading, fontSize: 22, lineHeight: 1.2, letterSpacing: "0.02em", wordBreak: "break-word" }}>
                {method.accountNumber}
              </Typography>
              {detail ? <Typography sx={{ mt: 0.25, fontSize: 13, color: brand.muted }}>{detail}</Typography> : null}
            </Box>
            <CopyNumber value={method.accountNumber} provider={provider} />
          </Box>
        );
      })}
    </Box>
  );
};
