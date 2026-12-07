import Box from "@mui/material/Box";
import { brand } from "@/theme/tokens";

export const AnnouncementBar = ({ items }: { items: string[] }) => (
  <Box
    sx={{
      bgcolor: brand.ink,
      color: brand.ivory,
      typography: "eyebrowSm",
      textAlign: "center",
      px: 2.5,
      py: 1,
      lineHeight: 1.6,
    }}
  >
    {items.map((item, index) => (
      <Box component="span" key={item}>
        {index > 0 ? (
          <Box component="span" aria-hidden sx={{ mx: 2, opacity: 0.5 }}>
            ·
          </Box>
        ) : null}
        {item}
      </Box>
    ))}
  </Box>
);
