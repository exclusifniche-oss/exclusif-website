"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { CheckIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { readLastOrder, type LastOrder } from "@/features/cart/last-order";
import { orderLink, recallOrderAccess, rememberOrderAccess } from "@/features/orders/order-access";
import { PayAndConfirm, useOrderPayments } from "@/features/payments/pay-and-confirm";
import { isPaidUp } from "@/features/payments/pay-first";
import { useSiteSettings } from "@/providers/settings-provider";
import { useMoney } from "@/hooks/use-currency-store";
import { useWhatsApp } from "@/features/whatsapp/use-whatsapp";
import { formatTzs, orderMessage, WHATSAPP_WORDS } from "@/features/whatsapp/whatsapp";
import { WHATSAPP_LANGUAGE } from "@/constants/whatsapp";
import { ApiError } from "@/services/api/client";
import { orderService, type OrderAccess, type OrderResponse } from "@/services/orders/order.service";
import { brand } from "@/theme/tokens";

const serif = "var(--font-cormorant), serif";

const STEPS = [
  {
    title: "We confirm by phone or WhatsApp",
    body: "Usually within an hour during shop hours. We check the address and the bottle you chose.",
  },
  {
    title: "We pack and dispatch",
    body: "Sealed box, wrapped by hand. Delivered in Dar es Salaam or by courier elsewhere in Tanzania, when we agreed.",
  },
  {
    title: "You pay as agreed",
    body: "We agree how you would like to pay when we confirm. Nothing has been charged online.",
  },
];

/** Where the business has shoppers pay first (HawiliERP → Settings → Checkout). */
const PAY_FIRST_STEPS = [
  {
    title: "You pay and send the message",
    body: "Pay the total to one of the ways above, then paste the message you get back — or add a photo of the receipt.",
  },
  {
    title: "We confirm your payment",
    body: "We check it and call or WhatsApp you about delivery. An order with no payment or proof 48 hours after it was placed is cancelled.",
  },
  {
    title: "We pack and dispatch",
    body: "Sealed box, wrapped by hand. Delivered in Dar es Salaam or by courier elsewhere in Tanzania, when we agreed.",
  },
];

/** An order as the server gives it back, shown as this page shows the one just placed. */
const fromOrder = (order: OrderResponse): LastOrder => ({
  order,
  delivery: { zoneLabel: null, fee: 0, address: "", giftWrap: false, giftMessage: "" },
  lines: order.items.map((item) => ({
    productId: String(item.productId),
    name: item.productName,
    houseName: null,
    sizeLabel: item.variantLabel ?? "",
    imageUrl: null,
    quantity: item.quantity,
    unitPrice: item.unitSellingPrice,
  })),
});

const Lookup = ({ orderNumber, onFound }: { orderNumber: string; onFound: (o: LastOrder, email: string) => void }) => {
  const [email, setEmail] = useState("");
  const lookup = useMutation({
    mutationFn: () => orderService.getConfirmation(orderNumber, { email: email.trim() }),
    onSuccess: (order) => onFound(fromOrder(order), email.trim()),
  });
  return (
    <Frame sx={{ py: { xs: 10, md: 14 }, maxWidth: 560 }}>
      <Eyebrow>Your order</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 36, md: 48 } }}>
        Order {orderNumber}
      </Typography>
      <Typography sx={{ mt: 2, color: brand.muted, fontSize: 15 }}>
        Open the link from your order message on WhatsApp, or enter the email you ordered with to see this order.
      </Typography>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) lookup.mutate();
        }}
        sx={{ mt: 3, display: "flex", gap: 1 }}
      >
        <TextField fullWidth type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" slotProps={{ htmlInput: { "aria-label": "Email" } }} />
        <Button type="submit" variant="contained" disabled={lookup.isPending}>
          Find
        </Button>
      </Box>
      {lookup.isError ? (
        <Typography sx={{ mt: 1.5, fontSize: 13, color: brand.error }}>
          {lookup.error instanceof ApiError && lookup.error.status === 404
            ? "We could not find an order with that number and email."
            : "Something went wrong. Please try again."}
        </Typography>
      ) : null}
    </Frame>
  );
};

export const OrderConfirmationClient = ({ orderNumber }: { orderNumber: string }) => {
  const [state, setState] = useState<LastOrder | null | undefined>(undefined);
  const { format } = useMoney();
  const whatsapp = useWhatsApp();
  const { checkout } = useSiteSettings();
  const payFirst = checkout.payFirst;
  // How the order is opened: its key (from checkout, this device, or the
  // link in the shopper's WhatsApp) and/or the email it was placed with.
  // A guest's payment is sent with it, so nothing is asked twice.
  const [access, setAccess] = useState<OrderAccess>({});
  const [origin, setOrigin] = useState("");
  // The same request as the payment panel's: it carries the order's status now.
  const { payments } = useOrderPayments(orderNumber, access);

  useEffect(() => {
    let active = true;
    const last = readLastOrder(orderNumber);
    const linkKey = new URLSearchParams(window.location.search).get("key") ?? "";
    // The key leaves the address bar once read: kept on this device
    // instead, so the page still opens on a reload.
    if (linkKey) {
      try {
        window.history.replaceState(null, "", window.location.pathname);
      } catch {}
    }
    const recalled = recallOrderAccess(orderNumber);
    const found: OrderAccess = {
      key: last?.order.accessKey || linkKey || recalled.key || undefined,
      email: last?.order.customerEmail || recalled.email || undefined,
    };
    setAccess(found);
    setOrigin(window.location.origin);
    rememberOrderAccess(orderNumber, found);
    if (last) {
      setState(last);
    } else if (!found.key && !found.email) {
      setState(null);
    } else {
      orderService
        .getConfirmation(orderNumber, found)
        .then((order) => active && setState(fromOrder(order)))
        .catch(() => active && setState(null));
    }
    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (state === undefined) return <Frame sx={{ minHeight: "60vh" }} />;
  if (state === null) {
    return (
      <Lookup
        orderNumber={orderNumber}
        onFound={(found, email) => {
          setAccess((prev) => ({ ...prev, email }));
          rememberOrderAccess(orderNumber, { email });
          setState(found);
        }}
      />
    );
  }

  const { order, delivery, lines } = state;
  // This tab holds the order as it was at checkout; the server's status wins once it answers.
  const status = payments.data?.orderStatus ?? order.status;
  const closed = status === "cancelled" || status === "refunded";
  // Paid already (a proof the business confirmed): nothing is left to pay below.
  const paid = payFirst && payments.data !== undefined && isPaidUp(payments.data.outstanding);
  // A payment sent and waiting: the panel's "Send your receipt on WhatsApp" speaks for it.
  const paymentWaiting = Boolean(payments.data?.confirmations.some((item) => item.status === "pending"));
  const steps = closed ? [] : payFirst ? PAY_FIRST_STEPS : STEPS;
  const firstName = order.customerName.trim().split(/\s+/)[0];
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const total = order.totalAmount + delivery.fee;

  return (
    <Frame sx={{ py: { xs: 7, md: 10 } }}>
      <Box sx={{ textAlign: "center", maxWidth: 640, mx: "auto" }}>
        <Box sx={{ mx: "auto", width: 48, height: 48, display: "grid", placeItems: "center", border: `1px solid ${brand.success}`, color: brand.success }}>
          <CheckIcon size={18} strokeWidth={1.5} />
        </Box>
        <Eyebrow sx={{ mt: 3.5 }}>Order received</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 42, md: 60 } }}>
          Thank you, {firstName}.
        </Typography>
        <Typography sx={{ mt: 2.5, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          Your order{" "}
          <Box component="strong" sx={{ color: brand.ink, fontWeight: 500 }}>
            {order.orderNumber}
          </Box>{" "}
          {closed
            ? `${status === "refunded" ? "was refunded" : "was cancelled"}. Nothing more needs to be paid for it.`
            : paid
              ? "is paid — thank you. We will call or WhatsApp you about delivery."
              : payFirst
                ? "is with us. Pay for it below and paste the payment message — we deliver once the payment is confirmed."
                : "is with us. We will call or WhatsApp you to confirm delivery and payment. Nothing has been charged online."}
        </Typography>
      </Box>

      {/* The order's key or email (from checkout, this device, the link, or typed to find it) lets a guest send proof. */}
      <Box sx={{ mt: { xs: 6, md: 8 }, mx: "auto", maxWidth: 976, "&:empty": { display: "none" } }}>
        <PayAndConfirm orderNumber={order.orderNumber} orderStatus={order.status} access={access} />
      </Box>

      <Box sx={{ mt: { xs: 6, md: 8 }, mx: "auto", maxWidth: 976, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: { xs: 6, md: 5 } }}>
        <Box>
          <Typography sx={{ fontFamily: serif, fontSize: 13, letterSpacing: "0.18em", textTransform: "uppercase", color: brand.muted, pb: 2, borderBottom: `1px solid ${brand.stone}` }}>
            Order summary
          </Typography>
          {lines.map((line) => (
            <Box key={line.productId} sx={{ display: "flex", gap: 2, py: 2, borderBottom: `1px solid ${brand.stone}` }}>
              {line.imageUrl ? (
                <Box sx={{ position: "relative", width: 72, height: 96, flexShrink: 0, bgcolor: brand.stone }}>
                  <Image src={line.imageUrl} alt={line.name} fill sizes="72px" style={{ objectFit: "cover" }} />
                </Box>
              ) : null}
              <Box sx={{ flex: 1 }}>
                {line.houseName ? (
                  <Eyebrow small tone="muted">
                    {line.houseName}
                  </Eyebrow>
                ) : null}
                <Typography sx={{ fontFamily: serif, fontSize: 19 }}>{line.name}</Typography>
                <Typography sx={{ fontSize: 12, color: brand.muted }}>
                  {[line.sizeLabel, `Qty ${line.quantity}`].filter(Boolean).join(" · ")}
                </Typography>
              </Box>
              <Typography sx={{ fontSize: 14 }}>{format(line.unitPrice * line.quantity)}</Typography>
            </Box>
          ))}
          <Box sx={{ py: 2, borderBottom: `1px solid ${brand.stone}`, fontSize: 14 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
              <span>Subtotal</span>
              <span>{format(subtotal)}</span>
            </Box>
            {order.discountAmount ? (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
                <span>Discount</span>
                <span>− {format(order.discountAmount)}</span>
              </Box>
            ) : null}
            {delivery.costText || delivery.fee ? (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
                <span>Delivery</span>
                <span>{delivery.costText ?? format(delivery.fee)}</span>
              </Box>
            ) : null}
          </Box>
          <Box sx={{ pt: 2, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <Eyebrow small tone="ink">
              Total
            </Eyebrow>
            <Typography sx={{ fontFamily: serif, fontSize: 28 }}>{format(total)}</Typography>
          </Box>
          {delivery.address || delivery.zoneLabel ? (
            <Box sx={{ mt: 4 }}>
              <Eyebrow small tone="ink">
                Delivering to
              </Eyebrow>
              <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted, lineHeight: 1.8, whiteSpace: "pre-line" }}>
                {[order.customerName, delivery.address, delivery.zoneLabel, order.customerPhone].filter(Boolean).join("\n")}
              </Typography>
              {delivery.giftWrap ? (
                <Typography sx={{ mt: 1, fontSize: 13, color: brand.muted }}>
                  Gift wrapped{delivery.giftMessage ? ` — “${delivery.giftMessage}”` : ""}
                </Typography>
              ) : null}
            </Box>
          ) : null}
        </Box>

        <Box>
          {steps.length > 0 ? (
            <Typography sx={{ fontFamily: serif, fontSize: 13, letterSpacing: "0.18em", textTransform: "uppercase", color: brand.muted, pb: 2, borderBottom: `1px solid ${brand.stone}` }}>
              Next steps
            </Typography>
          ) : null}
          {steps.map((step, i) => (
            <Box key={step.title} sx={{ py: 2.5, borderBottom: `1px solid ${brand.stone}` }}>
              <Typography sx={{ fontSize: 10, letterSpacing: "0.18em" }}>0{i + 1}</Typography>
              <Typography sx={{ mt: 0.5, fontFamily: serif, fontSize: 22 }}>{step.title}</Typography>
              <Typography sx={{ mt: 1, fontSize: 14, color: brand.muted, lineHeight: 1.7 }}>{step.body}</Typography>
            </Box>
          ))}
          <Box sx={{ mt: 3.5, display: "grid", gap: 1.25 }}>
            {whatsapp.number && !paymentWaiting ? (
              <Button
                variant="contained"
                onClick={() =>
                  whatsapp.open(
                    orderMessage(
                      {
                        shopName: whatsapp.shopName,
                        orderNumber: order.orderNumber,
                        items: lines.map((line) => ({ name: line.name, quantity: line.quantity, variant: line.sizeLabel })),
                        total: formatTzs(total),
                        url: origin && access.key ? orderLink(origin, order.orderNumber, access.key) : null,
                      },
                      WHATSAPP_LANGUAGE,
                    ),
                    { orderNumber: order.orderNumber },
                    { name: `Order ${order.orderNumber}`, price: total },
                  )
                }
                aria-label={`${WHATSAPP_WORDS[WHATSAPP_LANGUAGE].confirmOrder}: ${order.orderNumber}`}
                startIcon={<WhatsAppIcon size={16} strokeWidth={1.5} aria-hidden />}
              >
                {WHATSAPP_WORDS[WHATSAPP_LANGUAGE].confirmOrder}
              </Button>
            ) : null}
            <Button variant="text" component={NextLink} href="/shop" sx={{ mt: 1, mx: "auto", fontSize: 11 }}>
              Continue shopping
            </Button>
          </Box>
        </Box>
      </Box>
    </Frame>
  );
};
