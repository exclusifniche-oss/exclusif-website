"use client";

import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { useCurrencyStore } from "@/hooks/use-currency-store";
import { brand, easeCss } from "@/theme/tokens";

/** TZS | USD — display currency only; orders are always charged in TZS. */
export const CurrencyToggle = ({ size = "sm" }: { size?: "sm" | "md" }) => {
  const currency = useCurrencyStore((s) => s.currency);
  const options = useCurrencyStore((s) => s.options);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);

  return (
    <Box
      role="group"
      aria-label="Display currency"
      sx={{ display: "inline-flex", border: `1px solid ${brand.stone}` }}
    >
      {options.map((code) => {
        const active = code === currency;
        return (
          <ButtonBase
            key={code}
            onClick={() => setCurrency(code)}
            aria-pressed={active}
            sx={{
              px: size === "md" ? 2.5 : 1.25,
              py: size === "md" ? 1.25 : 0.5,
              fontSize: size === "md" ? 11 : 10,
              letterSpacing: "0.16em",
              fontWeight: 500,
              bgcolor: active ? brand.ink : "transparent",
              color: active ? brand.ivory : brand.muted,
              transition: `color .3s ${easeCss}, background-color .3s ${easeCss}`,
              "&:hover": { color: active ? brand.ivory : brand.ink },
            }}
          >
            {code}
          </ButtonBase>
        );
      })}
    </Box>
  );
};
