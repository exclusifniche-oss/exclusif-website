"use client";

import NextLink from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { AccountLoading, useSignedInOnly } from "@/features/account/account-client";
import { Field, FormNote, Panel } from "@/features/account/account-ui";
import { PASSWORD_RULE, passwordProblem } from "@/features/account/password-rule";
import { useLeaveForHome } from "@/features/account/use-shopper";
import { accountService, type Shopper } from "@/services/account/account.service";
import { ApiError } from "@/services/api/client";
import { fieldErrorProps } from "@/utils/form-errors";
import { isPhoneNumber } from "@/utils/phone";
import { brand } from "@/theme/tokens";

const problemText = (error: unknown, fallback: string) =>
  error instanceof ApiError && error.status && error.status < 500 && !error.fieldErrors ? error.message : fallback;

const Details = ({ shopper }: { shopper: Shopper }) => {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["account", "profile"], queryFn: () => accountService.profile() });
  const [form, setForm] = useState({ name: shopper.name, phone: "", whatsapp: "" });
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    if (profile.data) {
      setForm({ name: profile.data.name || shopper.name, phone: profile.data.phone, whatsapp: profile.data.whatsappNumber ?? "" });
    }
  }, [profile.data, shopper.name]);

  const save = useMutation({
    mutationFn: () => accountService.updateProfile({ name: form.name, phone: form.phone, whatsappNumber: form.whatsapp }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["account", "profile"], saved);
      queryClient.invalidateQueries({ queryKey: ["shopper"] });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = !form.name.trim() ? "Add your name." : !isPhoneNumber(form.phone) ? "Add a phone number we can call or WhatsApp." : null;
    setMissing(problem);
    if (!problem) save.mutate();
  };

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    save.reset();
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  return (
    <Panel title="Your details">
      {profile.isPending ? (
        <Typography sx={{ color: brand.muted, fontSize: 14 }}>Loading…</Typography>
      ) : (
        <Box component="form" noValidate onSubmit={submit} sx={{ display: "grid", gap: 3 }}>
          <Field label="Name" autoComplete="name" value={form.name} onChange={set("name")} {...fieldErrorProps(save.error, "name")} />
          <Field label="Email" value={shopper.email} disabled helperText="The email you sign in with." />
          <Field label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...fieldErrorProps(save.error, "phone")} />
          <Field
            label="WhatsApp (if different)"
            type="tel"
            value={form.whatsapp}
            onChange={set("whatsapp")}
            {...fieldErrorProps(save.error, "whatsappNumber")}
          />
          {missing ? <FormNote tone="error">{missing}</FormNote> : null}
          {save.isError && !(save.error instanceof ApiError && save.error.fieldErrors) ? (
            <FormNote tone="error">{problemText(save.error, "We could not save that just now. Please try again.")}</FormNote>
          ) : null}
          {save.isSuccess ? <FormNote tone="success">Saved.</FormNote> : null}
          <Box>
            <Button type="submit" variant="contained" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save details"}
            </Button>
          </Box>
        </Box>
      )}
    </Panel>
  );
};

const Password = () => {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [missing, setMissing] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: () => accountService.changePassword(current, next),
    onSuccess: () => {
      setCurrent("");
      setNext("");
    },
  });

  return (
    <Panel title="Password">
      <Box
        component="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const problem = !current ? "Enter your current password." : passwordProblem(next);
          setMissing(problem);
          if (!problem) change.mutate();
        }}
        sx={{ display: "grid", gap: 3 }}
      >
        <Field
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          {...fieldErrorProps(change.error, "currentPassword")}
        />
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          {...(fieldErrorProps(change.error, "password").error ? fieldErrorProps(change.error, "password") : { helperText: PASSWORD_RULE })}
        />
        {missing ? <FormNote tone="error">{missing}</FormNote> : null}
        {change.isError && !(change.error instanceof ApiError && change.error.fieldErrors) ? (
          <FormNote tone="error">{problemText(change.error, "We could not change it just now. Please try again.")}</FormNote>
        ) : null}
        {change.isSuccess ? <FormNote tone="success">Your password has changed.</FormNote> : null}
        <Box>
          <Button type="submit" variant="outlined" disabled={change.isPending}>
            {change.isPending ? "Changing…" : "Change password"}
          </Button>
        </Box>
      </Box>
    </Panel>
  );
};

const Delete = ({ shopper }: { shopper: Shopper }) => {
  const leaveForHome = useLeaveForHome();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const remove = useMutation({
    mutationFn: () => accountService.deleteAccount(typed),
    onSuccess: leaveForHome,
  });
  const matches = typed.trim().toLowerCase() === shopper.email.toLowerCase();

  return (
    <Panel title="Delete your account">
      <Typography sx={{ color: brand.muted, fontSize: 14, lineHeight: 1.7 }}>
        Your sign-in goes for good. Orders you placed stay with the shop, as our{" "}
        <Box component={NextLink} href="/privacy" sx={{ color: brand.ink, borderBottom: `1px solid ${brand.ink}` }}>
          privacy policy
        </Box>{" "}
        explains.
      </Typography>
      {open ? (
        <Box
          component="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (matches) remove.mutate();
          }}
          sx={{ mt: 3, display: "grid", gap: 2.5 }}
        >
          <Field label={`Type ${shopper.email} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          {remove.isError ? <FormNote tone="error">{problemText(remove.error, "We could not delete it just now. Please try again.")}</FormNote> : null}
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button
              type="submit"
              variant="contained"
              disabled={!matches || remove.isPending}
              sx={{ bgcolor: brand.error, "&:hover": { bgcolor: brand.error } }}
            >
              {remove.isPending ? "Deleting…" : "Delete my account"}
            </Button>
            <Button variant="text" onClick={() => setOpen(false)} sx={{ color: brand.muted }}>
              Keep it
            </Button>
          </Box>
        </Box>
      ) : (
        <Button variant="text" onClick={() => setOpen(true)} sx={{ mt: 2, px: 0, color: brand.error }}>
          Delete my account…
        </Button>
      )}
    </Panel>
  );
};

export const SettingsClient = () => {
  const shopper = useSignedInOnly("/account/settings");
  if (!shopper) return <AccountLoading />;

  return (
    <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
      <Box component={NextLink} href="/account" sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontSize: 13, color: brand.muted }}>
        <ArrowLeftIcon size={14} strokeWidth={1.5} /> Your account
      </Box>
      <Eyebrow sx={{ mt: 4 }}>Your account</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 40, md: 56 }, lineHeight: 1.05 }}>
        Your details
      </Typography>
      <Box sx={{ mt: { xs: 5, md: 7 }, display: "grid", gap: { xs: 3, md: 4 }, maxWidth: 720 }}>
        <Details shopper={shopper} />
        <Password />
        <Delete shopper={shopper} />
      </Box>
    </Frame>
  );
};
