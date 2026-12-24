"use client";

import NextLink from "next/link";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { AccountLoading, useSignedInOnly } from "@/features/account/account-client";
import { orderDate, orderStatusLabel } from "@/features/account/order-words";
import { PayAndConfirm } from "@/features/payments/pay-and-confirm";
import { useMoney } from "@/hooks/use-currency-store";
import { useSiteSettings } from "@/providers/settings-provider";
import { accountService } from "@/services/account/account.service";
import { brand, fonts } from "@/theme/tokens";

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 1, fontSize: strong ? 16 : 14, fontWeight: strong ? 500 : 400 }}>
    <span>{label}</span>
    <span>{value}</span>
  </Box>
);

export const OrderDetailClient = ({ orderNumber }: { orderNumber: string }) => {
  const shopper = useSignedInOnly(`/account/orders/${encodeURIComponent(orderNumber)}`);
  const { format } = useMoney();
  const { checkout } = useSiteSettings();
  const order = useQuery({
    queryKey: ["account", "order", orderNumber],
    queryFn: () => accountService.order(orderNumber),
    enabled: shopper !== null,
  });

  if (!shopper || order.isPending) return <AccountLoading />;

  const back = (
    <Box component={NextLink} href="/account" sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontSize: 13, color: brand.muted }}>
      <ArrowLeftIcon size={14} strokeWidth={1.5} /> Your account
    </Box>
  );

  if (order.isError || !order.data) {
    return (
      <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
        {back}
        <Typography variant="h1" sx={{ mt: 3, fontSize: { xs: 36, md: 48 } }}>
          {order.isError ? "We could not open this order" : "We could not find this order"}
        </Typography>
        <Typography sx={{ mt: 2, color: brand.muted, fontSize: 15 }}>
          {order.isError ? "Please try again in a moment." : "It may belong to another account. Your orders are listed on your account page."}
        </Typography>
      </Frame>
    );
  }

  const o = order.data;
  const subtotal = o.items.reduce((sum, item) => sum + item.lineTotal, 0);

  return (
    <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
      {back}
      <Eyebrow sx={{ mt: 4 }}>Order</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 36, md: 52 }, lineHeight: 1.05 }}>
        {o.orderNumber}
      </Typography>
      <Typography sx={{ mt: 1.5, color: brand.muted, fontSize: 14 }}>
        Placed {orderDate(o.createdAt)} · {orderStatusLabel(o.status)}
      </Typography>

      <Box sx={{ mt: { xs: 5, md: 7 }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.6fr 1fr" }, gap: { xs: 4, md: 6 }, alignItems: "start" }}>
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderTop: `1px solid ${brand.stone}` }}>
          {o.items.map((item) => (
            <Box
              component="li"
              key={item.id}
              sx={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 2, py: 2.5, borderBottom: `1px solid ${brand.stone}` }}
            >
              <Box>
                <Typography sx={{ fontFamily: fonts.heading, fontSize: 22, lineHeight: 1.15 }}>{item.productName}</Typography>
                <Typography sx={{ mt: 0.5, fontSize: 13, color: brand.muted }}>
                  {item.variantLabel ? `${item.variantLabel} · ` : ""}
                  {item.quantity} × {format(item.unitSellingPrice)}
                </Typography>
              </Box>
              <Typography sx={{ fontSize: 15 }}>{format(item.lineTotal)}</Typography>
            </Box>
          ))}
        </Box>

        <Box sx={{ border: `1px solid ${brand.stone}`, bgcolor: brand.paper, p: { xs: 3, md: 4 } }}>
          <Row label="Items" value={format(subtotal)} />
          {o.discountAmount > 0 ? <Row label="Discount" value={`− ${format(o.discountAmount)}`} /> : null}
          <Box sx={{ mt: 1, pt: 1, borderTop: `1px solid ${brand.stone}` }}>
            <Row label="Total" value={format(o.totalAmount)} strong />
          </Box>
          <Typography sx={{ mt: 2, fontSize: 13, color: brand.muted, lineHeight: 1.6 }}>
            {checkout.payFirst
              ? "Nothing is charged online. You pay by bank or mobile money and send us the reference; we deliver once the payment is confirmed."
              : "Nothing is charged online. We agree delivery and payment with you when we confirm."}
          </Typography>
          <Button component={NextLink} href="/contact" variant="outlined" sx={{ mt: 3 }}>
            Ask about this order
          </Button>
        </Box>
      </Box>

      {/* Signed in, the account shows the order is theirs: no email needed. */}
      <Box sx={{ mt: { xs: 5, md: 7 }, "&:empty": { display: "none" } }}>
        <PayAndConfirm orderNumber={o.orderNumber} orderStatus={o.status} />
      </Box>
    </Frame>
  );
};
