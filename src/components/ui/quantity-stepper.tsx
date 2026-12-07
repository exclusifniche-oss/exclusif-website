"use client";

import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { brand } from "@/theme/tokens";

export const QuantityStepper = ({
  value,
  onChange,
  min = 1,
  max = 10,
  size = "md",
  label = "Quantity",
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
  label?: string;
}) => {
  const h = size === "sm" ? 32 : 46;
  const w = size === "sm" ? 30 : 42;
  const button = {
    width: w,
    height: h,
    color: brand.muted,
    "&:hover": { color: brand.ink },
    "&.Mui-disabled": { opacity: 0.35 },
  } as const;
  return (
    <Box
      role="group"
      aria-label={label}
      sx={{ display: "inline-flex", alignItems: "center", border: `1px solid ${brand.stone}`, bgcolor: brand.paper }}
    >
      <ButtonBase aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(value - 1)} sx={button}>
        <MinusIcon size={14} strokeWidth={1.5} />
      </ButtonBase>
      <Box
        component="output"
        aria-live="polite"
        sx={{ minWidth: size === "sm" ? 24 : 36, textAlign: "center", fontSize: size === "sm" ? 13 : 14 }}
      >
        {value}
      </Box>
      <ButtonBase aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)} sx={button}>
        <PlusIcon size={14} strokeWidth={1.5} />
      </ButtonBase>
    </Box>
  );
};
