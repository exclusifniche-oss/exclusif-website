"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import { BotGuardField, useBotGuard } from "@/components/bot-guard";
import { CloseIcon, PaperclipIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { visuallyHidden } from "@/components/ui/visually-hidden";
import { Field, FormNote, Panel } from "@/features/account/account-ui";
import { orderDate } from "@/features/account/order-words";
import { useShopper } from "@/features/account/use-shopper";
import {
  amountText,
  asSentence,
  chosenMethod,
  confirmationStatus,
  OTHER_METHOD,
  parseAmount,
  paymentMethodChoices,
  paymentPanelMode,
  PROOF_LIMITS,
  proofErrors,
  proofFormProblems,
  type ProofField,
  type ProofForm,
} from "@/features/payments/pay-first";
import { fileSizeText, prepareProof, PROOF_ACCEPT, ProofFileProblem, type PreparedProof } from "@/features/payments/proof-file";
import { WaysToPay } from "@/features/payments/ways-to-pay";
import { useWhatsApp } from "@/features/whatsapp/use-whatsapp";
import { formatTzs, receiptMessage, WHATSAPP_WORDS } from "@/features/whatsapp/whatsapp";
import { WHATSAPP_LANGUAGE } from "@/constants/whatsapp";
import { useMoney } from "@/hooks/use-currency-store";
import { useSiteSettings } from "@/providers/settings-provider";
import {
  paymentConfirmationService,
  type OrderPayments,
  type PaymentConfirmation,
} from "@/services/orders/payment-confirmation.service";
import { BASE_CURRENCY, formatMoney } from "@/utils/currency";
import { brand, fonts } from "@/theme/tokens";

type Props = {
  orderNumber: string;
  /** The order's status as this page knows it; the server's answer wins (a thank-you page keeps the one from checkout). */
  orderStatus: string;
  /** The email the order was placed with — how a guest shows the order is theirs. A signed-in shopper needs none. */
  email?: string | null;
};

const TONE = { muted: brand.muted, success: brand.success, error: brand.error } as const;

const SentList = ({ items, mayResend }: { items: PaymentConfirmation[]; mayResend: boolean }) => {
  const { format } = useMoney();
  if (!items.length) return null;
  return (
    <Box sx={{ mt: 4 }}>
      <Eyebrow small tone="ink" sx={{ pb: 1.5, borderBottom: `1px solid ${brand.stone}` }}>
        What you sent
      </Eyebrow>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {items.map((item) => {
          const status = confirmationStatus(item);
          const sentOn = orderDate(item.submittedAt);
          return (
            <Box
              component="li"
              key={item.id}
              sx={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 2, py: 2, borderBottom: `1px solid ${brand.stone}` }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, wordBreak: "break-word" }}>{[item.method, item.reference].filter(Boolean).join(" · ")}</Typography>
                <Typography sx={{ mt: 0.25, fontSize: 12, color: brand.muted }}>
                  {[format(item.amount), sentOn ? `sent ${sentOn}` : ""].filter(Boolean).join(" · ")}
                </Typography>
                {item.status === "approved" ? (
                  <Typography sx={{ mt: 0.75, fontSize: 13, color: brand.muted }}>
                    {format(item.amountReceived ?? item.amount)} received.
                  </Typography>
                ) : null}
                {item.status === "rejected" ? (
                  <Typography sx={{ mt: 0.75, fontSize: 13, color: brand.muted, lineHeight: 1.6 }}>
                    {status.reason ? `Not confirmed: ${asSentence(status.reason)}` : "Not confirmed."}
                    {mayResend ? " You may send it again." : ""}
                  </Typography>
                ) : null}
              </Box>
              <Typography sx={{ fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: TONE[status.tone], textAlign: "right" }}>
                {status.label}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

/**
 * "Send your receipt on WhatsApp" while a payment the shopper sent waits to
 * be checked: the order, amount, method and reference, prefilled to the
 * shop's own WhatsApp — so the business hears of it even when nobody has
 * HawiliERP open. The shopper attaches the receipt's photo in the chat
 * (wa.me carries words only). Hidden while the shop has no WhatsApp number.
 */
const ReceiptOnWhatsApp = ({ orderNumber, payment }: { orderNumber: string; payment: PaymentConfirmation }) => {
  const whatsapp = useWhatsApp();
  if (!whatsapp.number) return null;
  const words = WHATSAPP_WORDS[WHATSAPP_LANGUAGE];
  const text = receiptMessage(
    {
      shopName: whatsapp.shopName,
      orderNumber,
      amount: formatTzs(payment.amount),
      method: payment.method,
      reference: payment.reference,
    },
    WHATSAPP_LANGUAGE,
  );
  return (
    <Box sx={{ mt: 4, display: "grid", gap: 1, justifyItems: "start" }}>
      <Button
        variant="outlined"
        onClick={() => whatsapp.open(text, { orderNumber })}
        aria-label={`${words.sendReceipt}: ${orderNumber}`}
        startIcon={<WhatsAppIcon size={16} strokeWidth={1.5} aria-hidden />}
      >
        {words.sendReceipt}
      </Button>
      <FormNote>{words.receiptHint}</FormNote>
    </Box>
  );
};

type FormState = Omit<ProofForm, "hasProof">;

const ProofFormView = ({
  orderNumber,
  email,
  outstanding,
  choices,
  queryKey,
}: {
  orderNumber: string;
  email: string;
  outstanding: number;
  choices: string[];
  queryKey: readonly unknown[];
}) => {
  const queryClient = useQueryClient();
  const guard = useBotGuard();
  const [form, setForm] = useState<FormState>(() => ({
    method: choices.length === 1 ? choices[0] : "",
    otherMethod: "",
    reference: "",
    amount: amountText(outstanding),
    note: "",
  }));
  const [proof, setProof] = useState<PreparedProof | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [problems, setProblems] = useState<Partial<Record<ProofField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [thanks, setThanks] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setThanks(false);
    const field: ProofField = key === "otherMethod" ? "method" : (key as ProofField);
    if (problems[field]) setProblems((p) => ({ ...p, [field]: undefined }));
  };

  const send = useMutation({
    mutationFn: () =>
      paymentConfirmationService.submit(
        orderNumber,
        {
          method: chosenMethod(form),
          reference: form.reference,
          amount: parseAmount(form.amount),
          note: form.note,
          proof: proof?.file ?? null,
          email,
        },
        guard.payload(),
      ),
    onSuccess: (confirmation) => {
      queryClient.setQueryData<OrderPayments>(queryKey, (current) =>
        current
          ? { ...current, confirmations: [confirmation, ...current.confirmations.filter((c) => c.id !== confirmation.id)] }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey });
      setForm((f) => ({ ...f, reference: "", note: "" }));
      setProof(null);
      setProblems({});
      setFormError(null);
      setThanks(true);
    },
    onError: (error) => {
      const found = proofErrors(error);
      setProblems(found.fields);
      setFormError(found.form);
      // The order may have been paid or closed meanwhile: read it again.
      if (!Object.keys(found.fields).length) void queryClient.invalidateQueries({ queryKey });
    },
  });

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setPreparing(true);
    setThanks(false);
    setProblems((p) => ({ ...p, proof: undefined }));
    try {
      const prepared = await prepareProof(file);
      setProof(prepared);
      setProblems((p) => ({ ...p, reference: undefined }));
    } catch (error) {
      setProof(null);
      setProblems((p) => ({ ...p, proof: error instanceof ProofFileProblem ? error.message : "We could not read that file. Please choose another." }));
    } finally {
      setPreparing(false);
    }
  };

  const submit = () => {
    setThanks(false);
    setFormError(null);
    const found = proofFormProblems({ ...form, hasProof: Boolean(proof) });
    setProblems(found);
    if (Object.keys(found).length || preparing) return;
    send.mutate();
  };

  const busy = send.isPending || preparing;

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      sx={{ position: "relative", display: "grid", gap: 2.5 }}
    >
      <BotGuardField value={guard.decoy} onChange={guard.setDecoy} />
      {choices.length ? (
        <Field
          select
          name="method"
          label="Paid with"
          value={form.method}
          onChange={(e) => set("method", e.target.value)}
          error={Boolean(problems.method) && form.method !== OTHER_METHOD}
          helperText={form.method !== OTHER_METHOD ? problems.method : undefined}
          slotProps={{
            select: {
              displayEmpty: true,
              renderValue: (value) =>
                value === OTHER_METHOD ? (
                  "Other"
                ) : value ? (
                  String(value)
                ) : (
                  <Box component="span" sx={{ color: brand.muted }}>
                    Choose how you paid
                  </Box>
                ),
              MenuProps: { PaperProps: { sx: { borderRadius: 0 } } },
            },
          }}
        >
          <MenuItem value="" disabled sx={{ fontSize: 14 }}>
            Choose how you paid
          </MenuItem>
          {choices.map((choice) => (
            <MenuItem key={choice} value={choice} sx={{ fontSize: 14 }}>
              {choice}
            </MenuItem>
          ))}
          <MenuItem value={OTHER_METHOD} sx={{ fontSize: 14 }}>
            Other
          </MenuItem>
        </Field>
      ) : null}
      {!choices.length || form.method === OTHER_METHOD ? (
        <Field
          name={choices.length ? "otherMethod" : "method"}
          label={choices.length ? "How you paid" : "Paid with"}
          placeholder="The bank or mobile money service you used"
          value={choices.length ? form.otherMethod : form.method}
          onChange={(e) => set(choices.length ? "otherMethod" : "method", e.target.value)}
          error={Boolean(problems.method)}
          helperText={problems.method}
          slotProps={{ htmlInput: { maxLength: PROOF_LIMITS.method } }}
        />
      ) : null}
      <Field
        name="reference"
        label="Transaction reference"
        placeholder="The code on your payment message"
        autoComplete="off"
        value={form.reference}
        onChange={(e) => set("reference", e.target.value)}
        error={Boolean(problems.reference)}
        helperText={problems.reference}
        slotProps={{ htmlInput: { maxLength: PROOF_LIMITS.reference } }}
      />
      <Field
        name="amount"
        label="Amount paid (TZS)"
        value={form.amount}
        onChange={(e) => set("amount", e.target.value)}
        error={Boolean(problems.amount)}
        helperText={problems.amount}
        slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
      />
      <Box>
        <Typography variant="eyebrowSm" component="p" sx={{ color: brand.ink, mb: 1 }}>
          Photo of the receipt
        </Typography>
        {proof ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, border: `1px solid ${brand.stone}`, px: 2, py: 1.25 }}>
            <PaperclipIcon size={16} strokeWidth={1.5} aria-hidden />
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {proof.file.name}
            </Typography>
            <Typography sx={{ fontSize: 12, color: brand.muted, flexShrink: 0 }}>{fileSizeText(proof.file.size)}</Typography>
            <ButtonBase
              type="button"
              onClick={() => setProof(null)}
              disabled={send.isPending}
              sx={{ p: 0.75, color: brand.muted, "&:hover": { color: brand.ink } }}
            >
              <CloseIcon size={14} strokeWidth={1.5} aria-hidden />
              <Box component="span" sx={visuallyHidden}>
                Remove the photo
              </Box>
            </ButtonBase>
          </Box>
        ) : (
          <Button
            component="label"
            variant="outlined"
            fullWidth
            disabled={busy}
            startIcon={<PaperclipIcon size={16} strokeWidth={1.5} aria-hidden />}
          >
            {preparing ? "Preparing your photo…" : "Add a photo or PDF"}
            <input
              type="file"
              name="proof"
              accept={PROOF_ACCEPT}
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void choose(file);
              }}
              style={visuallyHidden}
            />
          </Button>
        )}
        <Box sx={{ mt: 0.75 }}>
          <FormNote tone={problems.proof ? "error" : "muted"}>
            {problems.proof ?? "A screenshot or photo of the payment message, or the bank's PDF. Photos are made smaller before they are sent."}
          </FormNote>
        </Box>
      </Box>
      <Field
        name="note"
        label="Note (optional)"
        multiline
        minRows={2}
        value={form.note}
        onChange={(e) => set("note", e.target.value)}
        error={Boolean(problems.note)}
        helperText={problems.note}
        slotProps={{ htmlInput: { maxLength: PROOF_LIMITS.note } }}
      />
      <FormNote>A reference or a photo of the receipt is needed — or both.</FormNote>
      {formError ? <FormNote tone="error">{formError}</FormNote> : null}
      {thanks ? <FormNote tone="success">Thank you — we have it. We will check it and confirm.</FormNote> : null}
      <Button type="submit" variant="contained" disabled={busy}>
        {send.isPending ? "Sending…" : "Send payment details"}
      </Button>
    </Box>
  );
};

/**
 * An order's payments as its shopper may see them, while the business has
 * shoppers pay first — known by the order's email, or as the signed-in
 * shopper. The panel and the page around it share the one request (the
 * page reads the order's status now from it).
 */
export const useOrderPayments = (orderNumber: string, email?: string | null) => {
  const { checkout } = useSiteSettings();
  const signedIn = Boolean(useShopper().data);
  const key = email?.trim() ?? "";
  // Asked even on a cancelled order: the shopper may need to see why their proof was turned down.
  const enabled = checkout.payFirst && (key !== "" || signedIn);
  // Asked as the signed-in shopper, it sits under "account", which signing in or out clears.
  const queryKey = key ? ["order-payments", orderNumber, key] : ["account", "order-payments", orderNumber];
  const payments = useQuery({
    queryKey,
    queryFn: () => paymentConfirmationService.list(orderNumber, key || undefined),
    enabled,
  });
  return { payments, queryKey, enabled, key };
};

/**
 * "Pay and confirm", where the business has shoppers pay first: what the
 * order still owes, the ways to pay, the form for the reference and/or a
 * photo of the receipt, and what was sent with where it stands. Sending
 * records nothing — the business confirms it in HawiliERP. On a cancelled
 * order only what was sent (and why it was turned down), no form. Shows
 * nothing while pay-first is off, or when nothing was sent and none is owed.
 */
export const PayAndConfirm = ({ orderNumber, orderStatus, email }: Props) => {
  const { checkout } = useSiteSettings();
  const { format, isBase } = useMoney();
  const { payments, queryKey, enabled, key } = useOrderPayments(orderNumber, email);

  if (!enabled) return null;

  if (payments.isError) {
    return (
      <Panel title="Pay and confirm">
        <WaysToPay methods={checkout.paymentMethods} />
        <Box sx={{ mt: 2 }}>
          <FormNote tone="error">We could not open this order&apos;s payments just now.</FormNote>
        </Box>
        <Button variant="outlined" onClick={() => void payments.refetch()} sx={{ mt: 2 }}>
          Try again
        </Button>
      </Panel>
    );
  }
  if (!payments.data) return null;

  const { outstanding, confirmations } = payments.data;
  // The server's status wins: the page may hold the one from checkout.
  const status = payments.data.orderStatus ?? orderStatus;
  const mode = paymentPanelMode({ payFirst: checkout.payFirst, orderStatus: status, outstanding, sent: confirmations.length });
  if (mode === "hidden") return null;

  if (mode === "closed") {
    return (
      <Panel title="Payment">
        <Typography sx={{ fontSize: 14, color: brand.muted, lineHeight: 1.7 }}>
          {status === "refunded" ? "This order was refunded." : "This order is cancelled."} Nothing more needs to be paid for it.
        </Typography>
        <SentList items={confirmations} mayResend={false} />
      </Panel>
    );
  }

  if (mode === "history") {
    return (
      <Panel title="Payment" aside={<Eyebrow small sx={{ color: brand.success }}>Paid</Eyebrow>}>
        <Typography sx={{ fontSize: 14, color: brand.muted, lineHeight: 1.7 }}>Your payment is confirmed. Thank you.</Typography>
        <SentList items={confirmations} mayResend={false} />
      </Panel>
    );
  }

  const methods = checkout.paymentMethods;
  // Newest first: the payment the shop is about to check.
  const pending = confirmations.find((item) => item.status === "pending");
  return (
    <Panel
      title="Pay and confirm"
      aside={
        <Box sx={{ textAlign: "right" }}>
          <Eyebrow small tone="muted">
            Still to pay
          </Eyebrow>
          <Typography sx={{ mt: 0.5, fontFamily: fonts.heading, fontSize: { xs: 22, md: 26 }, lineHeight: 1.1 }}>{format(outstanding)}</Typography>
          {!isBase ? <Typography sx={{ fontSize: 12, color: brand.muted }}>{formatMoney(outstanding, BASE_CURRENCY)}</Typography> : null}
        </Box>
      }
    >
      <Typography sx={{ fontSize: 14, color: brand.muted, lineHeight: 1.7, maxWidth: 640 }}>
        {methods.length ? "Pay to one of these" : "Pay the amount still owed"}, then send us the transaction reference or a photo of the
        receipt. We deliver once the payment is confirmed.
      </Typography>
      <Box
        sx={{
          mt: 3,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: methods.length ? "1fr 1fr" : "1fr" },
          gap: { xs: 4, md: 5 },
          alignItems: "start",
        }}
      >
        {methods.length ? (
          <Box>
            <Eyebrow small tone="ink" sx={{ pb: 1.5, borderBottom: `1px solid ${brand.stone}` }}>
              Ways to pay
            </Eyebrow>
            <WaysToPay methods={methods} />
          </Box>
        ) : null}
        <ProofFormView
          orderNumber={orderNumber}
          email={key}
          outstanding={outstanding}
          choices={paymentMethodChoices(methods)}
          queryKey={queryKey}
        />
      </Box>
      {pending ? <ReceiptOnWhatsApp orderNumber={orderNumber} payment={pending} /> : null}
      <SentList items={confirmations} mayResend />
    </Panel>
  );
};
