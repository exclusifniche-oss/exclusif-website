import Box from "@mui/material/Box";
import { brand } from "@/theme/tokens";

/** Below this width the bar keeps one line: only `narrow` shows. */
const NARROW_MAX = "359.98px";

export const AnnouncementBar = ({
  items,
  narrow = items[items.length - 1],
}: {
  items: string[];
  /** The one message a very small phone (under 360px) shows. */
  narrow?: string;
}) => (
  <Box
    sx={{
      bgcolor: brand.ink,
      color: brand.ivory,
      typography: "eyebrowSm",
      textAlign: "center",
      px: 2.5,
      py: 1,
      lineHeight: 1.6,
      [`@media (max-width: ${NARROW_MAX})`]: {
        "& [data-wide-only]": { display: "none" },
        px: 1.5,
        whiteSpace: "nowrap",
      },
    }}
  >
    {items.map((item, index) => (
      <Box
        component="span"
        key={item}
        data-wide-only={item === narrow ? undefined : ""}
      >
        {index > 0 ? (
          <Box
            component="span"
            aria-hidden
            data-wide-only=""
            sx={{ mx: 2, opacity: 0.5 }}
          >
            ·
          </Box>
        ) : null}
        {item}
      </Box>
    ))}
  </Box>
);
