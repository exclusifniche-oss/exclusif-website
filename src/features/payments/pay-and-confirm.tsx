"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { BotGuardField, useBotGuard } from "@/components/bot-guard";
import { CheckIcon, CloseIcon, PaperclipIcon, WhatsAppIcon } from "@/components/ui/icons";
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
} from "@/features/payments/pay-first";
import { findPaymentMethod, findTransactionCode, paymentFieldsFromMessage } from "@/features/payments/payment-message";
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
import type { OrderAccess } from "@/services/orders/order.service";
import { BASE_CURRENCY, formatMoney } from "@/utils/currency";
import { brand, fonts } from "@/theme/tokens";

type Props = {
  orderNumber: string;
  /** The order's status as this page knows it; the server's answer wins (a thank-you page keeps the one from checkout). */
  orderStatus: string;
  /** How a guest shows the order is theirs: its key from checkout, or its email. A signed-in shopper needs neither. */
  access?: OrderAccess;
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

/** A one-tap choice, as the shop's own filter chips look. */
const ChoiceChip = ({ label, on, onPick }: { label: string; on: boolean; onPick: () => void }) => (
  <ButtonBase
    type="button"
    aria-pressed={on}
    onClick={onPick}
    sx={{
      minHeight: 40,
      px: 2,
      border: `1px solid ${on ? brand.ink : brand.stone}`,
      bgcolor: on ? brand.ink : brand.paper,
      color: on ? brand.ivory : brand.ink,
      fontSize: 11,
      letterSpacing: "0.16em",
      textTransform: "uppercase",
      transition: "background-color .2s, color .2s, border-color .2s",
      "&:hover": { borderColor: brand.ink },
    }}
  >
    {label}
  </ButtonBase>
);

/** A small text-only action beside a line of words ("Change", "I paid a different amount"). */
const InlineAction = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <ButtonBase
    type="button"
    onClick={onClick}
    sx={{ fontSize: 13, color: brand.ink, textDecoration: "underline", textUnderlineOffset: 3, "&:hover": { color: brand.muted } }}
  >
    {children}
  </ButtonBase>
);

/**
 * The shopper's payment proof, in as few steps as it takes (2026-12-27):
 * ONE box for the message their bank or mobile money sent (or just its
 * code) — the code and the service are read from it; the amount is what is
 * owed unless they say otherwise; a photo of the receipt may go instead of
 * the message, or with it. "Paid with" is asked only when the message does
 * not say and the shop has more than one way. Sending records nothing —
 * the shop checks it.
 */
const ProofFormView = ({
  orderNumber,
  access,
  outstanding,
  choices,
  queryKey,
}: {
  orderNumber: string;
  /** The order's key or email — sent for a guest; a signed-in shopper needs neither. */
  access?: OrderAccess;
  outstanding: number;
  choices: string[];
  queryKey: readonly unknown[];
}) => {
  const queryClient = useQueryClient();
  const guard = useBotGuard();
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState("");
  const [changingMethod, setChangingMethod] = useState(false);
  const [otherMethod, setOtherMethod] = useState("");
  const [otherAmount, setOtherAmount] = useState(false);
  const [amount, setAmount] = useState(() => amountText(outstanding));
  const [proof, setProof] = useState<PreparedProof | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [problems, setProblems] = useState<Partial<Record<ProofField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [thanks, setThanks] = useState(false);

  const code = useMemo(() => findTransactionCode(message), [message]);
  const detected = useMemo(() => findPaymentMethod(message, choices), [message, choices]);
  const onlyChoice = choices.length === 1 ? choices[0] : "";
  const method = picked
    ? chosenMethod({ method: picked, otherMethod })
    : (detected ?? onlyChoice) || (choices.length === 0 ? otherMethod.trim() : "");
  // Asked only when nothing says it: no message naming it, no single way.
  const asksMethod = changingMethod || (!picked && !detected && !onlyChoice);
  const typesOwnMethod = picked === OTHER_METHOD || (choices.length === 0 && asksMethod);

  const preview = useMemo(
    () => (proof && proof.file.type.startsWith("image/") ? URL.createObjectURL(proof.file) : null),
    [proof],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const clear = (field: ProofField) => {
    setThanks(false);
    if (problems[field]) setProblems((p) => ({ ...p, [field]: undefined }));
  };

  const send = useMutation({
    mutationFn: () => {
      const { reference, note } = paymentFieldsFromMessage(message, PROOF_LIMITS);
      return paymentConfirmationService.submit(
        orderNumber,
        { method, reference, amount: parseAmount(amount), note, proof: proof?.file ?? null, access },
        guard.payload(),
      );
    },
    onSuccess: (confirmation) => {
      queryClient.setQueryData<OrderPayments>(queryKey, (current) =>
        current
          ? { ...current, confirmations: [confirmation, ...current.confirmations.filter((c) => c.id !== confirmation.id)] }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey });
      setMessage("");
      setProof(null);
      setProblems({});
      setFormError(null);
      setThanks(true);
    },
    onError: (error) => {
      const found = proofErrors(error);
      setProblems(found.fields);
      setFormError(found.form);
      if (found.fields.method) setChangingMethod(true);
      if (found.fields.amount) setOtherAmount(true);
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
      setProblems((p) => ({ ...p, message: undefined }));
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
    const found = proofFormProblems({ message, method, amount, hasProof: Boolean(proof) });
    setProblems(found);
    if (found.method) setChangingMethod(true);
    if (found.amount) setOtherAmount(true);
    if (Object.keys(found).length || preparing) return;
    send.mutate();
  };

  const busy = send.isPending || preparing;
  const typed = parseAmount(amount);
  const shownAmount = typed > 0 ? typed : outstanding;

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
      <Box>
        <Field
          name="message"
          label="Payment message or code"
          placeholder="Paste the message you got after paying, or type its transaction code"
          multiline
          minRows={3}
          autoComplete="off"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            clear("message");
          }}
          error={Boolean(problems.message)}
          helperText={problems.message ?? (code ? undefined : "One of the two is enough: the message, or a photo below.")}
          slotProps={{ htmlInput: { spellCheck: false } }}
        />
        {code ? (
          <Box role="status" sx={{ mt: 1, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, color: brand.success }}>
            <CheckIcon size={16} strokeWidth={1.5} aria-hidden />
            <Typography sx={{ fontSize: 13, color: brand.ink, overflowWrap: "anywhere" }}>
              Code{" "}
              <Box component="strong" sx={{ fontWeight: 500 }}>
                {code}
              </Box>
              {method && !asksMethod ? ` · ${method}` : null}
            </Typography>
            {method && !asksMethod && choices.length > 0 ? <InlineAction onClick={() => setChangingMethod(true)}>Change</InlineAction> : null}
          </Box>
        ) : null}
      </Box>

      {asksMethod && choices.length > 0 ? (
        <Box role="group" aria-label="Paid with">
          <Typography variant="eyebrowSm" component="p" sx={{ color: problems.method ? brand.error : brand.ink, mb: 1 }}>
            {problems.method ?? "Paid with"}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {[...choices, OTHER_METHOD].map((option) => (
              <ChoiceChip
                key={option}
                label={option === OTHER_METHOD ? "Other" : option}
                on={picked === option}
                onPick={() => {
                  setPicked(option);
                  setChangingMethod(option === OTHER_METHOD);
                  clear("method");
                }}
              />
            ))}
          </Box>
        </Box>
      ) : null}

      {typesOwnMethod ? (
        <Field
          name="method"
          label={choices.length ? "How did you pay?" : "Paid with"}
          placeholder="The bank or mobile money service you used"
          value={otherMethod}
          onChange={(e) => {
            setOtherMethod(e.target.value);
            clear("method");
          }}
          error={Boolean(problems.method)}
          helperText={problems.method}
          slotProps={{ htmlInput: { maxLength: PROOF_LIMITS.method } }}
        />
      ) : null}

      {otherAmount ? (
        <Field
          name="amount"
          label="Amount paid (TZS)"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            clear("amount");
          }}
          error={Boolean(problems.amount)}
          helperText={problems.amount}
          slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
        />
      ) : (
        <Box sx={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: 1.5 }}>
          <Typography sx={{ fontSize: 14, color: brand.muted }}>
            Amount paid:{" "}
            <Box component="strong" sx={{ color: brand.ink, fontWeight: 500 }}>
              {formatMoney(shownAmount, BASE_CURRENCY)}
            </Box>
          </Typography>
          <InlineAction onClick={() => setOtherAmount(true)}>I paid a different amount</InlineAction>
        </Box>
      )}

      <Box>
        {proof ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, border: `1px solid ${brand.stone}`, px: 2, py: 1.25 }}>
            {preview ? (
              <Box
                component="img"
                src={preview}
                alt="Your receipt"
                sx={{ width: 48, height: 48, objectFit: "cover", border: `1px solid ${brand.stone}`, flexShrink: 0 }}
              />
            ) : (
              <PaperclipIcon size={16} strokeWidth={1.5} aria-hidden />
            )}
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
            {preparing ? "Preparing your photo…" : "Add a photo (optional)"}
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
            {problems.proof ?? "A screenshot or photo of the receipt, or your bank's PDF. Photos are made smaller before they are sent."}
          </FormNote>
        </Box>
      </Box>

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
 * shoppers pay first — opened by the order's key or email, or as the
 * signed-in shopper. The panel and the page around it share the one request
 * (the page reads the order's status now from it).
 */
export const useOrderPayments = (orderNumber: string, access: OrderAccess = {}) => {
  const { checkout } = useSiteSettings();
  const signedIn = Boolean(useShopper().data);
  const key = access.key?.trim() ?? "";
  const email = access.email?.trim() ?? "";
  const guest = key !== "" || email !== "";
  // Asked even on a cancelled order: the shopper may need to see why their proof was turned down.
  const enabled = checkout.payFirst && (guest || signedIn);
  // Asked as the signed-in shopper, it sits under "account", which signing in or out clears.
  const queryKey = guest ? ["order-payments", orderNumber, key, email] : ["account", "order-payments", orderNumber];
  const payments = useQuery({
    queryKey,
    queryFn: () => paymentConfirmationService.list(orderNumber, guest ? { key, email } : undefined),
    enabled,
  });
  return { payments, queryKey, enabled };
};

/**
 * "Pay and confirm", where the business has shoppers pay first: what the
 * order still owes, the ways to pay, the one-box form for the payment
 * message and/or a photo of the receipt, and what was sent with where it stands. Sending
 * records nothing — the business confirms it in HawiliERP. On a cancelled
 * order only what was sent (and why it was turned down), no form. Shows
 * nothing while pay-first is off, or when nothing was sent and none is owed.
 */
export const PayAndConfirm = ({ orderNumber, orderStatus, access }: Props) => {
  const { checkout } = useSiteSettings();
  const { format, isBase } = useMoney();
  const { payments, queryKey, enabled } = useOrderPayments(orderNumber, access);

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
        {methods.length ? "Pay to one of these" : "Pay the amount still owed"}, then paste below the message you get back. We deliver once
        the payment is confirmed.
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
          access={access}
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
