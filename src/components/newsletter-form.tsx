"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputBase from "@mui/material/InputBase";
import Typography from "@mui/material/Typography";
import { BotGuardField, useBotGuard } from "@/components/bot-guard";
import { ApiError } from "@/services/api/client";
import { newsletterService } from "@/services/notifications/newsletter.service";
import { alpha, brand } from "@/theme/tokens";

/**
 * Newsletter sign-up (POST storefront/newsletter). `variant="dark"` is the
 * underlined footer field; `"light"` the boxed field + button on the home page.
 */
export const NewsletterForm = ({ variant }: { variant: "dark" | "light" }) => {
  const [email, setEmail] = useState("");
  const guard = useBotGuard();
  const mutation = useMutation({
    mutationFn: () => newsletterService.subscribe(email.trim(), guard.payload()),
    onSuccess: () => setEmail(""),
  });
  const dark = variant === "dark";
  const message = mutation.isSuccess
    ? "Thank you — you're on the list. Watch your inbox for a welcome note."
    : mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.isError
        ? "We could not sign you up just now. Please try again."
        : null;

  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (email.trim()) mutation.mutate();
      }}
      noValidate={false}
    >
      <BotGuardField value={guard.decoy} onChange={guard.setDecoy} />
      <Box
        sx={
          dark
            ? { display: "flex", borderBottom: `1px solid ${alpha.ivory30}`, mt: 2 }
            : { display: "flex", gap: 1, maxWidth: 440, mx: "auto", mt: 4, flexDirection: { xs: "column", sm: "row" } }
        }
      >
        <InputBase
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={dark ? "Your email" : "Your email address"}
          inputProps={{ "aria-label": "Email address", autoComplete: "email" }}
          sx={
            dark
              ? {
                  flex: 1,
                  py: 1,
                  fontSize: 14,
                  color: brand.ivory,
                  "& input::placeholder": { color: alpha.ivory50, opacity: 1 },
                }
              : {
                  flex: 1,
                  px: 2,
                  height: 48,
                  fontSize: 14,
                  bgcolor: brand.paper,
                  border: `1px solid ${brand.stone}`,
                }
          }
        />
        {dark ? (
          <Box
            component="button"
            type="submit"
            disabled={mutation.isPending}
            sx={{
              border: 0,
              bgcolor: "transparent",
              color: brand.cognacLight,
              typography: "eyebrowSm",
              cursor: "pointer",
              px: 0.5,
              "&:hover": { color: brand.ivory },
            }}
          >
            {mutation.isPending ? "…" : "Join"}
          </Box>
        ) : (
          <Button type="submit" variant="contained" disabled={mutation.isPending} sx={{ flexShrink: 0 }}>
            {mutation.isPending ? "Subscribing…" : "Subscribe"}
          </Button>
        )}
      </Box>
      {message ? (
        <Typography
          role="status"
          sx={{
            mt: 1.5,
            fontSize: 12,
            color: dark ? (mutation.isSuccess ? alpha.ivory70 : brand.cognacLight) : mutation.isSuccess ? brand.success : brand.error,
          }}
        >
          {message}
        </Typography>
      ) : null}
    </Box>
  );
};
