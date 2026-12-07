"use client";

import Box from "@mui/material/Box";
import Snackbar from "@mui/material/Snackbar";
import { useUiStore } from "@/hooks/use-ui-store";
import { alpha, brand } from "@/theme/tokens";

/** The one toast: "Added to bag · Velours d'Ivoire · 50 ml", etc. */
export const Toaster = () => {
  const toast = useUiStore((s) => s.toast);
  const dismiss = useUiStore((s) => s.dismissToast);
  return (
    <Snackbar
      key={toast?.id}
      open={Boolean(toast)}
      autoHideDuration={3000}
      onClose={(_, reason) => reason !== "clickaway" && dismiss()}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      message={
        toast ? (
          <Box>
            <Box sx={{ fontWeight: 500 }}>{toast.title}</Box>
            {toast.detail ? <Box sx={{ color: alpha.ivory50, fontSize: 13, mt: 0.25 }}>{toast.detail}</Box> : null}
          </Box>
        ) : null
      }
      ContentProps={{ sx: { bgcolor: brand.ink } }}
    />
  );
};
