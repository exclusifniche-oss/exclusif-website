"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { LiveBagLine } from "@/app/api/bag/route";
import { CloseIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { TERMS_VERSION } from "@/constants/site";
import { DELIVERY_AREAS, deliveryAreaById, deliveryAreaHint, deliveryCostText, deliveryNote } from "@/constants/delivery";
import { saveLastOrder } from "@/features/cart/last-order";
import { rememberOrderAccess } from "@/features/orders/order-access";
import { orderVariantLabel } from "@/features/catalog/size-text";
import { WaysToPay } from "@/features/payments/ways-to-pay";
import { useShopper } from "@/features/account/use-shopper";
import { accountService } from "@/services/account/account.service";
import { MAX_QUANTITY, bagSubtotal, useBagHydrated, useBagStore, type BagLine } from "@/hooks/use-bag-store";
import { useMoney } from "@/hooks/use-currency-store";
import { ApiError } from "@/services/api/client";
import { couponService } from "@/services/coupons/coupon.service";
import { orderService } from "@/services/orders/order.service";
import { useSiteSettings } from "@/providers/settings-provider";
import { isPhoneNumber, PHONE_HINT } from "@/utils/phone";
import { brand } from "@/theme/tokens";

const serif = "var(--font-cormorant), serif";

/** The gift card's message, at most this long (HawiliERP keeps up to 500). */
const GIFT_MESSAGE_MAX = 200;

type Form = {
  name: string;
  phone: string;
  whatsapp: string;
  sameWhatsapp: boolean;
  email: string;
  zone: string;
  address: string;
  giftWrap: boolean;
  giftMessage: string;
  terms: boolean;
};

type Errors = Partial<Record<keyof Form | "form", string>>;

const EMPTY: Form = {
  name: "",
  phone: "",
  whatsapp: "",
  sameWhatsapp: true,
  email: "",
  zone: "",
  address: "",
  giftWrap: false,
  giftMessage: "",
  terms: false,
};

const validate = (form: Form): Errors => {
  const errors: Errors = {};
  if (!form.name.trim()) errors.name = "Please tell us your name.";
  if (!form.phone.trim()) errors.phone = "We need a number to confirm your order.";
  else if (!isPhoneNumber(form.phone)) errors.phone = PHONE_HINT;
  if (!form.sameWhatsapp && form.whatsapp.trim() && !isPhoneNumber(form.whatsapp)) errors.whatsapp = PHONE_HINT;
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = "That email does not look right.";
  if (!form.zone) errors.zone = "Choose where we should deliver.";
  if (!form.address.trim()) errors.address = "A street, building or landmark helps our rider.";
  if (!form.terms) errors.terms = "Please accept the terms to place your order.";
  return errors;
};

/** Re-reads price and stock for every bag line; updates held prices. */
const useLiveBag = (lines: BagLine[], enabled: boolean) => {
  const ids = lines.map((l) => l.productId).sort().join(",");
  const add = useBagStore((s) => s.add);
  const query = useQuery({
    queryKey: ["bag-live", ids],
    queryFn: async () => {
      const response = await fetch(`/api/bag?ids=${encodeURIComponent(ids)}`);
      if (!response.ok) throw new Error("Could not check prices");
      return ((await response.json()) as { lines: LiveBagLine[] }).lines;
    },
    enabled: enabled && ids.length > 0,
    staleTime: 15_000,
  });
  const live = useMemo(() => new Map((query.data ?? []).map((l) => [l.productId, l])), [query.data]);

  useEffect(() => {
    for (const line of lines) {
      const current = live.get(line.productId);
      // A line added while its size was not known yet takes the size once the catalogue knows it.
      const betterSize = Boolean(current?.sizeLabel) && current?.sizeLabel !== line.sizeLabel;
      if (current && (current.price !== line.unitPrice || betterSize)) {
        const { quantity, ...rest } = line;
        add({ ...rest, unitPrice: current.price, sizeLabel: betterSize ? current.sizeLabel : rest.sizeLabel }, 0);
        void quantity;
      }
    }
  }, [live, lines, add]);

  const unavailable = (productId: string) =>
    query.isSuccess && (!live.has(productId) || live.get(productId)?.stockStatus === "OUT_OF_STOCK");
  return { unavailable, checked: query.isSuccess };
};

const SummaryRow = ({ label, value, muted }: { label: string; value: string; muted?: boolean }) => (
  <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: 14, py: 0.75, color: muted ? brand.muted : brand.ink }}>
    <span>{label}</span>
    <span>{value}</span>
  </Box>
);

export const CartClient = () => {
  const hydrated = useBagHydrated();
  const lines = useBagStore((s) => s.lines);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const clear = useBagStore((s) => s.clear);
  const { format, isBase } = useMoney();
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState<{ code: string; discount: number } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { unavailable } = useLiveBag(lines, hydrated);

  // A signed-in shopper's details fill the form once; anything already typed stays.
  const shopperQuery = useShopper();
  const shopper = shopperQuery.data;
  const profile = useQuery({
    queryKey: ["account", "profile"],
    queryFn: () => accountService.profile(),
    enabled: Boolean(shopper),
    staleTime: 60_000,
  });
  useEffect(() => {
    if (!shopper) return;
    const known = profile.data;
    setForm((f) => {
      const whatsapp = known?.whatsappNumber ?? "";
      const differentWhatsapp = Boolean(whatsapp) && whatsapp !== (known?.phone ?? "");
      return {
        ...f,
        name: f.name || known?.name || shopper.name || "",
        phone: f.phone || known?.phone || "",
        email: f.email || known?.email || shopper.email || "",
        ...(f.whatsapp || !differentWhatsapp ? {} : { whatsapp, sameWhatsapp: false }),
      };
    });
  }, [shopper, profile.data]);

  const { checkout } = useSiteSettings();
  // Where the business takes orders from accounts only (HawiliERP →
  // Settings → Checkout), say so before the form is filled, not after.
  // Pay first needs no email any more: the order's own key opens it.
  const signInFirst = !checkout.guestCheckout && !shopper && !shopperQuery.isPending;
  // Gift wrap is offered only while HawiliERP → Settings → Checkout has it on
  // (an order asking for it otherwise is refused); its price is set there too.
  const giftWrapOffered = checkout.giftWrap.enabled;
  const giftWrap = giftWrapOffered && form.giftWrap;
  const giftWrapFee = giftWrap ? checkout.giftWrap.fee : 0;
  const subtotal = bagSubtotal(lines);
  const zone = deliveryAreaById(form.zone);
  const discount = applied ? Math.min(applied.discount, subtotal) : 0;
  // Delivery is never added: HawiliERP does not charge it (see constants/delivery).
  const total = Math.max(0, subtotal - discount) + giftWrapFee;
  const blocked = lines.some((l) => unavailable(l.productId));

  // A coupon is priced against the subtotal it was checked with; re-check when that changes.
  const couponMutation = useMutation({
    mutationFn: (code: string) => couponService.preview(code, subtotal),
    onSuccess: (result, code) =>
      result.valid ? setApplied({ code, discount: result.discountAmount }) : setApplied(null),
  });
  useEffect(() => {
    if (applied && !couponMutation.isPending) couponMutation.mutate(applied.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const order = useMutation({
    mutationFn: () =>
      orderService.createOrder({
        customerName: form.name.trim(),
        customerPhone: form.phone.trim(),
        whatsappNumber: (form.sameWhatsapp ? form.phone : form.whatsapp).trim() || undefined,
        customerEmail: form.email.trim() || null,
        items: lines.map((l) => ({ productId: Number(l.productId), quantity: l.quantity, variantLabel: orderVariantLabel(l.sizeLabel) })),
        couponCode: applied?.code,
        acceptTerms: true,
        termsVersion: TERMS_VERSION,
        deliveryNotes: zone ? deliveryNote(zone) : undefined,
        deliveryAddress: form.address.trim(),
        giftWrap,
        giftMessage: giftWrap ? form.giftMessage.trim().slice(0, GIFT_MESSAGE_MAX) || undefined : undefined,
      }),
    onSuccess: (created) => {
      // The order's key opens it again on this device, and from the WhatsApp link.
      rememberOrderAccess(created.orderNumber, { key: created.accessKey, email: created.customerEmail });
      saveLastOrder({
        order: created,
        delivery: {
          zoneLabel: zone?.area ?? null,
          fee: 0,
          costText: zone ? deliveryCostText(zone, format) : null,
          address: form.address.trim(),
          giftWrap,
          giftMessage: giftWrap ? form.giftMessage.trim() : "",
        },
        lines: lines.map((l) => ({
          productId: l.productId,
          name: l.name,
          houseName: l.houseName,
          sizeLabel: l.sizeLabel,
          imageUrl: l.imageUrl,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      });
      router.push(`/order-confirmation/${encodeURIComponent(created.orderNumber)}`);
      clear();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        const fieldMap: Record<string, keyof Form> = {
          customerName: "name",
          customerPhone: "phone",
          whatsappNumber: "whatsapp",
          customerEmail: "email",
        };
        const next: Errors = {};
        for (const [field, messages] of Object.entries(error.fieldErrors ?? {})) {
          const key = fieldMap[field];
          if (key) next[key] = messages[0];
        }
        next.form =
          error.code === "insufficient_stock"
            ? "One of your bottles has just sold out. Please check your bag."
            : Object.keys(next).length
              ? "Please check the highlighted fields."
              : error.message;
        setErrors(next);
      } else {
        setErrors({ form: "We could not place your order just now. Please try again, or message us on WhatsApp." });
      }
    },
  });

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      formRef.current?.querySelector(`[name="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!blocked && !signInFirst) order.mutate();
  };

  if (!hydrated) {
    return <Frame sx={{ minHeight: "60vh" }} />;
  }

  if (!lines.length && !order.isSuccess) {
    return (
      <Frame sx={{ py: { xs: 10, md: 14 }, textAlign: "center" }}>
        <Eyebrow>Bag</Eyebrow>
        <Typography variant="h1" sx={{ mt: 3, fontSize: { xs: 40, md: 60 } }}>
          Your bag is empty
        </Typography>
        <Typography sx={{ mt: 2.5, mx: "auto", maxWidth: 380, color: brand.muted, fontSize: 15 }}>
          Nothing here yet. The collection is small and worth taking slowly.
        </Typography>
        <Button variant="contained" component={NextLink} href="/shop" sx={{ mt: 4.5 }}>
          Explore the collection
        </Button>
      </Frame>
    );
  }

  const field = {
    fullWidth: true,
    slotProps: { inputLabel: { shrink: true } },
  } as const;
  const label = (text: string) => (
    <Typography variant="eyebrowSm" component="span" sx={{ color: brand.ink }}>
      {text}
    </Typography>
  );
  const labelled = { "& .MuiInputLabel-root": { position: "static", transform: "none", mb: 1 }, "& legend": { display: "none" }, "& fieldset": { top: 0 } };

  return (
    <Frame>
      <Box sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 4, md: 5 }, borderBottom: `1px solid ${brand.stone}` }}>
        <Eyebrow sx={{ mb: 2 }}>Checkout</Eyebrow>
        <Typography variant="h1" sx={{ fontSize: { xs: 42, md: 56 } }}>
          Your bag
        </Typography>
        <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted }}>
          {lines.length} line{lines.length === 1 ? "" : "s"} · we will confirm everything by phone or WhatsApp.
        </Typography>
      </Box>

      <Box
        component="form"
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 400px", lg: "1fr 492px" }, gap: { xs: 5, md: 6, lg: 8 }, py: { xs: 5, md: 5 }, pb: { xs: 10, md: 14 } }}
      >
        <Box>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderTop: `1px solid ${brand.stone}` }}>
            {lines.map((line) => {
              const out = unavailable(line.productId);
              return (
                <Box component="li" key={line.productId} sx={{ display: "flex", gap: 2, py: 3, borderBottom: `1px solid ${brand.stone}` }}>
                  <Box component={NextLink} href={`/fragrance/${line.fragranceSlug}`} sx={{ position: "relative", width: 96, height: 128, flexShrink: 0, bgcolor: brand.stone }}>
                    {line.imageUrl ? <Image src={line.imageUrl} alt={line.name} fill sizes="96px" style={{ objectFit: "cover" }} /> : null}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                    {line.houseName ? (
                      <Eyebrow small tone="muted">
                        {line.houseName}
                      </Eyebrow>
                    ) : null}
                    <Typography sx={{ fontFamily: serif, fontSize: 20, lineHeight: 1.2, mt: 0.25 }}>{line.name}</Typography>
                    <Typography sx={{ fontSize: 12, color: brand.muted, mt: 0.5 }}>
                      {[line.sizeLabel, line.concentration].filter(Boolean).join(" · ")}
                    </Typography>
                    {out ? (
                      <Typography sx={{ fontSize: 12, color: brand.error, mt: 0.5 }}>
                        Sold out since you added it — please remove it to continue.
                      </Typography>
                    ) : null}
                    <Box sx={{ mt: "auto", pt: 2, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                      <QuantityStepper size="sm" value={line.quantity} max={MAX_QUANTITY} onChange={(q) => setQuantity(line.productId, q)} label={`Quantity of ${line.name}`} />
                      <Typography sx={{ fontSize: 14 }}>{format(line.unitPrice * line.quantity)}</Typography>
                      <ButtonBase onClick={() => remove(line.productId)} sx={{ ml: "auto", gap: 0.75, typography: "eyebrowSm", color: brand.muted, "&:hover": { color: brand.ink } }}>
                        <CloseIcon size={12} strokeWidth={1.5} /> Remove
                      </ButtonBase>
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>

          <Box sx={{ mt: 4 }}>
            <Eyebrow small tone="ink" sx={{ mb: 1.5 }}>
              Coupon
            </Eyebrow>
            <Box sx={{ display: "flex", gap: 1 }}>
              <TextField
                value={coupon}
                onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                placeholder="Enter a code"
                fullWidth
                slotProps={{ htmlInput: { "aria-label": "Coupon code" } }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (coupon.trim()) couponMutation.mutate(coupon.trim());
                  }
                }}
              />
              <Button variant="outlined" disabled={!coupon.trim() || couponMutation.isPending} onClick={() => couponMutation.mutate(coupon.trim())} sx={{ flexShrink: 0 }}>
                Apply
              </Button>
            </Box>
            {applied ? (
              <Typography sx={{ mt: 1, fontSize: 12, color: brand.success }}>
                {applied.code} applied — {format(discount)} off.{" "}
                <ButtonBase onClick={() => setApplied(null)} sx={{ fontSize: 12, textDecoration: "underline", color: brand.muted }}>
                  Remove
                </ButtonBase>
              </Typography>
            ) : couponMutation.isError || (couponMutation.isSuccess && !couponMutation.data.valid) ? (
              <Typography sx={{ mt: 1, fontSize: 12, color: brand.error }}>
                {couponMutation.error instanceof ApiError ? couponMutation.error.message : "That code is not recognised."}
              </Typography>
            ) : null}
          </Box>

          <Typography variant="h2" sx={{ mt: 7, fontSize: 28 }}>
            Your details
          </Typography>
          {signInFirst ? (
            <Box role="note" sx={{ mt: 3, border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: 2.5, py: 2.5 }}>
              <Typography sx={{ fontSize: 14, color: brand.ink }}>Orders are taken from shopper accounts. Sign in, or create one, to place this order.</Typography>
              <Box sx={{ mt: 2, display: "flex", flexWrap: "wrap", gap: 1.25 }}>
                <Button component={NextLink} href="/login?next=%2Fcart" variant="contained">
                  Sign in
                </Button>
                <Button component={NextLink} href="/register?next=%2Fcart" variant="outlined">
                  Create an account
                </Button>
              </Box>
            </Box>
          ) : null}
          <Box sx={{ mt: 3, display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, ...labelled }}>
            <TextField
              {...field}
              name="name"
              label={label("Full name")}
              autoComplete="name"
              placeholder="Your full name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              error={Boolean(errors.name)}
              helperText={errors.name}
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />
            <TextField
              {...field}
              name="phone"
              label={label("Phone")}
              autoComplete="tel"
              type="tel"
              placeholder="+255 7XX XXX XXX"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              error={Boolean(errors.phone)}
              helperText={errors.phone}
            />
            <Box>
              <TextField
                {...field}
                name="whatsapp"
                label={label("WhatsApp number")}
                type="tel"
                placeholder="+255 7XX XXX XXX"
                value={form.sameWhatsapp ? form.phone : form.whatsapp}
                disabled={form.sameWhatsapp}
                onChange={(e) => set("whatsapp", e.target.value)}
                error={Boolean(errors.whatsapp)}
                helperText={errors.whatsapp}
              />
              <FormControlLabel
                control={<Checkbox checked={form.sameWhatsapp} onChange={(e) => set("sameWhatsapp", e.target.checked)} />}
                label="Same as phone"
                sx={{ mt: 0.5, "& .MuiFormControlLabel-label": { fontSize: 12, color: brand.muted } }}
              />
            </Box>
            <TextField
              {...field}
              name="email"
              label={label("Email (optional)")}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              error={Boolean(errors.email)}
              helperText={
                errors.email ?? "For your order confirmation, and to find this order again by email."
              }
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />
          </Box>

          <Typography variant="h2" sx={{ mt: 7, fontSize: 28 }}>
            Delivery
          </Typography>
          <Box sx={{ mt: 3, display: "grid", gap: 3, ...labelled }}>
            <TextField
              {...field}
              select
              name="zone"
              label={label("Area")}
              value={form.zone}
              onChange={(e) => set("zone", e.target.value)}
              error={Boolean(errors.zone)}
              helperText={
                errors.zone ?? (
                  <Box component={NextLink} href="/policies#delivery" sx={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
                    Delivery areas, times and costs
                  </Box>
                )
              }
              slotProps={{ ...field.slotProps, select: {
                  displayEmpty: true,
                  // Closed, the field names the area alone; the hint stays in the list.
                  renderValue: (value) =>
                    deliveryAreaById(String(value))?.area ?? (
                      <Box component="span" sx={{ color: brand.muted }}>
                        Select a delivery area
                      </Box>
                    ),
                  MenuProps: { PaperProps: { sx: { borderRadius: 0 } } },
                },
              }}
            >
              <MenuItem value="" disabled sx={{ fontSize: 14 }}>
                Select a delivery area
              </MenuItem>
              {DELIVERY_AREAS.map((z) => (
                <MenuItem key={z.id} value={z.id} sx={{ fontSize: 14, display: "flex", justifyContent: "space-between", gap: 3 }}>
                  <span>{z.area}</span>
                  <Box component="span" sx={{ color: brand.muted, fontSize: 12 }}>
                    {deliveryAreaHint(z, format)}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
            <TextField
              {...field}
              name="address"
              label={label("Address or landmark")}
              multiline
              minRows={3}
              autoComplete="street-address"
              placeholder="Street, building, or a landmark our rider will recognise"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              error={Boolean(errors.address)}
              helperText={errors.address}
            />
            {giftWrapOffered ? (
              <Box sx={{ border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: 2, py: 1 }}>
                <FormControlLabel
                  control={<Checkbox checked={form.giftWrap} onChange={(e) => set("giftWrap", e.target.checked)} />}
                  label={
                    <>
                      Gift wrap{" "}
                      <Box component="span" sx={{ color: brand.muted }}>
                        · {checkout.giftWrap.fee > 0 ? format(checkout.giftWrap.fee) : "Complimentary"}
                      </Box>
                    </>
                  }
                  sx={{ "& .MuiFormControlLabel-label": { fontSize: 14 } }}
                />
                {form.giftWrap ? (
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder="A short message for the card (optional)"
                    value={form.giftMessage}
                    onChange={(e) => set("giftMessage", e.target.value.slice(0, GIFT_MESSAGE_MAX))}
                    helperText={`${form.giftMessage.length}/${GIFT_MESSAGE_MAX}`}
                    sx={{ mb: 1.5, "& .MuiFormHelperText-root": { textAlign: "right", mr: 0 } }}
                    slotProps={{ htmlInput: { "aria-label": "Gift message", maxLength: GIFT_MESSAGE_MAX } }}
                  />
                ) : null}
              </Box>
            ) : null}
          </Box>

          {checkout.payFirst ? (
            <Box sx={{ mt: 6, border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: 2.5, py: 2.5 }}>
              <Typography sx={{ fontFamily: serif, fontSize: 13, letterSpacing: "0.18em", textTransform: "uppercase", color: brand.cognac }}>
                How to pay
              </Typography>
              <Typography sx={{ mt: 1, fontSize: 14, color: brand.muted }}>
                Place your order, pay the total{checkout.paymentMethods.length ? " to one of these" : ""}, then paste the payment message
                on the next page — your order is delivered once the payment is confirmed.
              </Typography>
              {checkout.paymentMethods.length ? (
                <Box sx={{ mt: 1.5 }}>
                  <WaysToPay methods={checkout.paymentMethods} />
                </Box>
              ) : null}
            </Box>
          ) : (
            <Box sx={{ mt: 6, border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: 2.5, py: 2.5 }}>
              <Typography sx={{ fontFamily: serif, fontSize: 13, letterSpacing: "0.18em", textTransform: "uppercase", color: brand.cognac }}>
                What happens next
              </Typography>
              <Typography sx={{ mt: 1, fontSize: 14, color: brand.muted }}>
                We&apos;ll call or WhatsApp you to confirm your order, delivery and payment. Nothing is charged online.
              </Typography>
            </Box>
          )}

          <FormControlLabel
            control={<Checkbox name="terms" checked={form.terms} onChange={(e) => set("terms", e.target.checked)} />}
            label={
              <span>
                I agree to the{" "}
                <Box component={NextLink} href="/terms" target="_blank" sx={{ textDecoration: "underline" }}>
                  terms
                </Box>{" "}
                and{" "}
                <Box component={NextLink} href="/privacy" target="_blank" sx={{ textDecoration: "underline" }}>
                  privacy policy
                </Box>
                {checkout.payFirst
                  ? ", and understand that my order is delivered once my payment is confirmed."
                  : ", and understand that payment is arranged after confirmation."}
              </span>
            }
            sx={{ mt: 3, alignItems: "flex-start", "& .MuiFormControlLabel-label": { fontSize: 14, color: brand.muted, pt: 0.6 } }}
          />
          {errors.terms ? <Typography sx={{ fontSize: 12, color: brand.error, ml: 4 }}>{errors.terms}</Typography> : null}
        </Box>

        <Box>
          <Box sx={{ position: { md: "sticky" }, top: 112, border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: 3, py: 3 }}>
            <Eyebrow small tone="ink" sx={{ mb: 2 }}>
              Order summary
            </Eyebrow>
            <SummaryRow label="Subtotal" value={format(subtotal)} />
            {discount ? <SummaryRow label={`Discount (${applied?.code})`} value={`− ${format(discount)}`} /> : null}
            <SummaryRow label="Delivery" value={zone ? deliveryCostText(zone, format) : "—"} />
            {giftWrap ? <SummaryRow label="Gift wrap" value={giftWrapFee > 0 ? format(giftWrapFee) : "Complimentary"} /> : null}
            <Box sx={{ mt: 1.5, pt: 2, borderTop: `1px solid ${brand.stone}`, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <Eyebrow small tone="ink">
                Total
              </Eyebrow>
              <Typography sx={{ fontFamily: serif, fontSize: 28 }}>{format(total)}</Typography>
            </Box>
            {!isBase ? (
              <Typography sx={{ mt: 0.5, fontSize: 12, color: brand.muted, textAlign: "right" }}>
                You will be charged TZS {Math.round(total).toLocaleString("en-US")}
              </Typography>
            ) : null}
            <Typography sx={{ mt: 0.5, fontSize: 12, color: brand.muted, textAlign: "right" }}>
              Delivery is not included: we confirm it with you when we call.
            </Typography>
            {errors.form ? (
              <Typography role="alert" sx={{ mt: 2, fontSize: 13, color: brand.error }}>
                {errors.form}
              </Typography>
            ) : null}
            <Button type="submit" variant="contained" fullWidth disabled={order.isPending || blocked || signInFirst} sx={{ mt: 2.5 }}>
              {order.isPending ? "Placing your order…" : "Place order"}
            </Button>
            <Typography sx={{ mt: 1.5, fontSize: 12, color: brand.muted, textAlign: "center" }}>Nothing is charged online.</Typography>
          </Box>
        </Box>
      </Box>
    </Frame>
  );
};
