"use client";

import NextLink from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import { AuthPage, Field, FormNote } from "@/features/account/account-ui";
import { PASSWORD_RULE, passwordProblem } from "@/features/account/password-rule";
import { useSetShopper } from "@/features/account/use-shopper";
import { accountService } from "@/services/account/account.service";
import { ApiError } from "@/services/api/client";
import { fieldErrorProps } from "@/utils/form-errors";
import { isPhoneNumber } from "@/utils/phone";
import { safeRedirectPath } from "@/utils/safe-redirect";
import { brand } from "@/theme/tokens";

const link = { color: brand.ink, borderBottom: `1px solid ${brand.ink}` } as const;

/** What went wrong, in the shopper's words. */
const problemText = (error: unknown, fallback: string): string => {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Too many tries just now. Please wait a minute and try again.";
    if (error.status && error.status < 500 && error.message) return error.message;
  }
  return fallback;
};

/** Where to go after signing in: back where they came from, never off this site. */
const useNext = () => safeRedirectPath(useSearchParams().get("next"), "/account");

const withNext = (path: string, next: string) => (next === "/account" ? path : `${path}?next=${encodeURIComponent(next)}`);

export const SignInForm = () => {
  const router = useRouter();
  const next = useNext();
  const setShopper = useSetShopper();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState<string | null>(null);

  const signIn = useMutation({
    mutationFn: () => accountService.signIn(email, password),
    onSuccess: (shopper) => {
      setShopper(shopper);
      router.replace(next);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setMissing("Enter your email and your password.");
    setMissing(null);
    signIn.mutate();
  };

  return (
    <AuthPage
      eyebrow="Your account"
      title="Sign in"
      lead={
        <>
          New here?{" "}
          <Box component={NextLink} href={withNext("/register", next)} sx={link}>
            Create an account
          </Box>{" "}
          — or simply order as a guest from your bag.
        </>
      }
    >
      <Box component="form" noValidate onSubmit={submit} sx={{ display: "grid", gap: 3 }}>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {missing ? <FormNote tone="error">{missing}</FormNote> : null}
        {signIn.isError ? (
          <FormNote tone="error">{problemText(signIn.error, "We could not sign you in just now. Please try again.")}</FormNote>
        ) : null}
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
          <Button type="submit" variant="contained" disabled={signIn.isPending}>
            {signIn.isPending ? "Signing in…" : "Sign in"}
          </Button>
          <Box component={NextLink} href="/forgot-password" sx={{ ...link, fontSize: 13, color: brand.muted, borderColor: brand.stone }}>
            Forgot your password?
          </Box>
        </Box>
      </Box>
    </AuthPage>
  );
};

export const SignUpForm = () => {
  const router = useRouter();
  const next = useNext();
  const setShopper = useSetShopper();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [accepted, setAccepted] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const signUp = useMutation({
    mutationFn: () => accountService.signUp(form),
    onSuccess: (shopper) => {
      setShopper(shopper);
      router.replace(next);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = !form.name.trim()
      ? "Add your name."
      : !form.email.trim().includes("@")
        ? "Add your email address."
        : !isPhoneNumber(form.phone)
          ? "Add a phone number we can call or WhatsApp."
          : passwordProblem(form.password) ?? (accepted ? null : "Please accept the terms to create your account.");
    setMissing(problem);
    if (!problem) signUp.mutate();
  };

  const fieldError = (field: string) => fieldErrorProps(signUp.error, field);
  const otherProblem =
    signUp.isError && !(signUp.error instanceof ApiError && signUp.error.fieldErrors)
      ? problemText(signUp.error, "We could not create your account just now. Please try again.")
      : null;

  return (
    <AuthPage
      eyebrow="Your account"
      title="Create an account"
      lead={
        <>
          Follow your orders and check out faster. Already have one?{" "}
          <Box component={NextLink} href={withNext("/login", next)} sx={link}>
            Sign in
          </Box>
        </>
      }
    >
      <Box component="form" noValidate onSubmit={submit} sx={{ display: "grid", gap: 3 }}>
        <Field label="Name" autoComplete="name" value={form.name} onChange={set("name")} {...fieldError("name")} />
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} {...fieldError("email")} />
        <Field label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...fieldError("phone")} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set("password")}
          {...(fieldError("password").error ? fieldError("password") : { helperText: PASSWORD_RULE })}
        />
        <FormControlLabel
          control={<Checkbox checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />}
          label={
            <Typography sx={{ fontSize: 14, color: brand.muted }}>
              I accept the{" "}
              <Box component={NextLink} href="/terms" target="_blank" sx={link}>
                terms
              </Box>{" "}
              and have read the{" "}
              <Box component={NextLink} href="/privacy" target="_blank" sx={link}>
                privacy policy
              </Box>
              .
            </Typography>
          }
          sx={{ alignItems: "flex-start", "& .MuiCheckbox-root": { pt: 0.25 } }}
        />
        {missing ? <FormNote tone="error">{missing}</FormNote> : null}
        {otherProblem ? <FormNote tone="error">{otherProblem}</FormNote> : null}
        <Box>
          <Button type="submit" variant="contained" disabled={signUp.isPending}>
            {signUp.isPending ? "Creating your account…" : "Create account"}
          </Button>
        </Box>
      </Box>
    </AuthPage>
  );
};

export const ForgotPasswordForm = () => {
  const [email, setEmail] = useState("");
  const [missing, setMissing] = useState<string | null>(null);
  const send = useMutation({ mutationFn: () => accountService.forgotPassword(email) });

  if (send.isSuccess) {
    return (
      <AuthPage
        eyebrow="Your account"
        title="Check your email"
        lead="If an account here uses that address, a link to choose a new password is on its way. It works for one hour."
      >
        <Button component={NextLink} href="/login" variant="outlined">
          Back to sign in
        </Button>
      </AuthPage>
    );
  }

  return (
    <AuthPage eyebrow="Your account" title="Forgot your password?" lead="Tell us the email you signed up with and we will send you a link to choose a new one.">
      <Box
        component="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!email.trim().includes("@")) return setMissing("Enter the email you signed up with.");
          setMissing(null);
          send.mutate();
        }}
        sx={{ display: "grid", gap: 3 }}
      >
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {missing ? <FormNote tone="error">{missing}</FormNote> : null}
        {send.isError ? <FormNote tone="error">{problemText(send.error, "We could not send the link just now. Please try again.")}</FormNote> : null}
        <Box sx={{ display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap" }}>
          <Button type="submit" variant="contained" disabled={send.isPending}>
            {send.isPending ? "Sending…" : "Send the link"}
          </Button>
          <Box component={NextLink} href="/login" sx={{ ...link, fontSize: 13 }}>
            Back to sign in
          </Box>
        </Box>
      </Box>
    </AuthPage>
  );
};

export const ResetPasswordForm = () => {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [missing, setMissing] = useState<string | null>(null);
  const reset = useMutation({ mutationFn: () => accountService.resetPassword({ token, email, password }) });

  if (!token || !email) {
    return (
      <AuthPage eyebrow="Your account" title="This link is incomplete" lead="Open the link from the email again, or ask for a new one.">
        <Button component={NextLink} href="/forgot-password" variant="outlined">
          Send a new link
        </Button>
      </AuthPage>
    );
  }

  if (reset.isSuccess) {
    return (
      <AuthPage eyebrow="Your account" title="Password changed" lead="Sign in with your new password.">
        <Button component={NextLink} href="/login" variant="contained">
          Sign in
        </Button>
      </AuthPage>
    );
  }

  return (
    <AuthPage eyebrow="Your account" title="Choose a new password" lead={<>For {email}.</>}>
      <Box
        component="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const problem = passwordProblem(password) ?? (password === again ? null : "The two passwords are not the same.");
          setMissing(problem);
          if (!problem) reset.mutate();
        }}
        sx={{ display: "grid", gap: 3 }}
      >
        <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} helperText={PASSWORD_RULE} />
        <Field label="Type it again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        {missing ? <FormNote tone="error">{missing}</FormNote> : null}
        {reset.isError ? (
          <FormNote tone="error">{problemText(reset.error, "This link has expired or was already used. Ask for a new one.")}</FormNote>
        ) : null}
        <Box>
          <Button type="submit" variant="contained" disabled={reset.isPending}>
            {reset.isPending ? "Saving…" : "Save new password"}
          </Button>
        </Box>
      </Box>
    </AuthPage>
  );
};
