import Box from "@mui/material/Box";
import { StarIcon } from "@/components/ui/icons";
import { brand } from "@/theme/tokens";

export const Stars = ({ value, size = 12 }: { value: number; size?: number }) => (
  <Box component="span" role="img" aria-label={`${value} out of 5 stars`} sx={{ display: "inline-flex", gap: 0.25, color: brand.cognac }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <StarIcon key={n} size={size} strokeWidth={1.5} fill={Math.round(value) >= n ? brand.cognac : "none"} />
    ))}
  </Box>
);
