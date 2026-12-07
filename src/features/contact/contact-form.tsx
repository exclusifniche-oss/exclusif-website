"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { BotGuardField, useBotGuard } from "@/components/bot-guard";
import { ApiError } from "@/services/api/client";
import { enquiryService } from "@/services/enquiries/enquiry.service";
import { isPhoneNumber } from "@/utils/phone";
import { brand } from "@/theme/tokens";

export const ContactForm = () => {
  const [name, setName] = useState("");
  const [reach, setReach] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const guard = useBotGuard();

  const send = useMutation({
    mutationFn: () => {
      const value = reach.trim();
      const isEmail = value.includes("@");
      return enquiryService.create(
        { name: name.trim(), message: message.trim(), ...(isEmail ? { email: value } : { phone: value }) },
        guard.payload(),
      );
    },
    onSuccess: () => {
      setName("");
      setReach("");
      setMessage("");
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "We could not send that just now. Please try again or use WhatsApp."),
  });

  if (send.isSuccess) {
    return (
      <Box sx={{ border: `1px solid ${brand.stone}`, bgcolor: brand.paper, p: 4 }}>
        <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 28 }}>Thank you.</Typography>
        <Typography sx={{ mt: 1, color: brand.muted, fontSize: 15 }}>We have your message and will reply soon.</Typography>
        <Button variant="outlined" sx={{ mt: 3 }} onClick={() => send.reset()}>
          Send another
        </Button>
      </Box>
    );
  }

  const labelled = { "& .MuiInputLabel-root": { position: "static", transform: "none", mb: 1 }, "& legend": { display: "none" }, "& fieldset": { top: 0 } };
  const label = (text: string) => (
    <Typography variant="eyebrowSm" component="span" sx={{ color: brand.ink }}>
      {text}
    </Typography>
  );

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const value = reach.trim();
        if (!name.trim() || !message.trim()) return setError("Please add your name and a message.");
        if (!value || (!value.includes("@") && !isPhoneNumber(value))) return setError("Add an email address or a phone number so we can reply.");
        setError(null);
        send.mutate();
      }}
      sx={{ display: "grid", gap: 3, ...labelled }}
    >
      <BotGuardField value={guard.decoy} onChange={guard.setDecoy} />
      <TextField label={label("Name")} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" fullWidth slotProps={{ inputLabel: { shrink: true } }} />
      <TextField label={label("Email or phone")} value={reach} onChange={(e) => setReach(e.target.value)} fullWidth slotProps={{ inputLabel: { shrink: true } }} />
      <TextField label={label("Message")} value={message} onChange={(e) => setMessage(e.target.value)} multiline minRows={5} fullWidth slotProps={{ inputLabel: { shrink: true } }} />
      {error ? (
        <Typography role="alert" sx={{ fontSize: 13, color: brand.error }}>
          {error}
        </Typography>
      ) : null}
      <Box>
        <Button type="submit" variant="contained" disabled={send.isPending}>
          {send.isPending ? "Sending…" : "Send message"}
        </Button>
      </Box>
    </Box>
  );
};
