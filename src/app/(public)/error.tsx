"use client";

import { useEffect } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { brand } from "@/theme/tokens";

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Frame sx={{ py: { xs: 12, md: 16 }, textAlign: "center" }}>
      <Eyebrow>Something went wrong</Eyebrow>
      <Typography variant="h1" sx={{ mt: 3, fontSize: { xs: 40, md: 56 } }}>
        We could not open this page.
      </Typography>
      <Typography sx={{ mt: 2, color: brand.muted, fontSize: 15 }}>Please try again in a moment.</Typography>
      <Box sx={{ mt: 4 }}>
        <Button variant="contained" onClick={reset}>
          Try again
        </Button>
      </Box>
    </Frame>
  );
}
