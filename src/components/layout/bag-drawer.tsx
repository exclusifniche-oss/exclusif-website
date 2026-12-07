"use client";

import Image from "next/image";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { CloseIcon, ICON } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import {
  MAX_QUANTITY,
  bagCount,
  bagSubtotal,
  useBagHydrated,
  useBagStore,
} from "@/hooks/use-bag-store";
import { useMoney } from "@/hooks/use-currency-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { brand } from "@/theme/tokens";

export const BagDrawer = () => {
  const open = useUiStore((s) => s.bagOpen);
  const setOpen = useUiStore((s) => s.setBagOpen);
  const hydrated = useBagHydrated();
  const lines = useBagStore((s) => s.lines);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const { format } = useMoney();
  const pathname = usePathname();
  const close = () => setOpen(false);

  // Navigating (e.g. to checkout) closes the bag.
  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  const items = hydrated ? lines : [];
  const count = bagCount(items);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={close}
      slotProps={{ paper: { sx: { width: "100%", maxWidth: 440, bgcolor: brand.paper, display: "flex" } } }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 3,
          py: 2.5,
          borderBottom: `1px solid ${brand.stone}`,
        }}
      >
        <Typography component="h2" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 22 }}>
          Your bag{" "}
          <Box component="span" sx={{ color: brand.muted }}>
            ({count})
          </Box>
        </Typography>
        <IconButton aria-label="Close bag" onClick={close} sx={{ mr: -1.25 }}>
          <CloseIcon {...ICON} />
        </IconButton>
      </Box>

      {items.length === 0 ? (
        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", px: 4, textAlign: "center" }}>
          <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 28 }}>Your bag is empty</Typography>
          <Typography sx={{ mt: 1.5, color: brand.muted, fontSize: 14 }}>
            The collection is small and worth taking slowly.
          </Typography>
          <Button variant="contained" component={NextLink} href="/shop" sx={{ mt: 4 }} onClick={close}>
            Explore the collection
          </Button>
        </Box>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, flex: 1, overflowY: "auto" }}>
            {items.map((line) => (
              <Box
                component="li"
                key={line.productId}
                sx={{ display: "flex", gap: 2, px: 3, py: 2.5, borderBottom: `1px solid ${brand.stone}` }}
              >
                <Box
                  component={NextLink}
                  href={`/fragrance/${line.fragranceSlug}`}
                  onClick={close}
                  sx={{ position: "relative", width: 84, height: 112, flexShrink: 0, bgcolor: brand.stone }}
                >
                  {line.imageUrl ? (
                    <Image src={line.imageUrl} alt={line.name} fill sizes="84px" style={{ objectFit: "cover" }} />
                  ) : null}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                      {line.houseName ? (
                        <Eyebrow small tone="muted">
                          {line.houseName}
                        </Eyebrow>
                      ) : null}
                      <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 19, lineHeight: 1.25, mt: 0.25 }}>
                        {line.name}
                      </Typography>
                      <Typography sx={{ fontSize: 12, color: brand.muted, mt: 0.5 }}>{line.sizeLabel}</Typography>
                    </Box>
                    <IconButton
                      aria-label={`Remove ${line.name} ${line.sizeLabel}`}
                      onClick={() => remove(line.productId)}
                      sx={{ alignSelf: "flex-start", p: 0.75, mr: -0.75, color: brand.muted }}
                    >
                      <CloseIcon size={14} strokeWidth={1.5} />
                    </IconButton>
                  </Box>
                  <Box sx={{ mt: "auto", pt: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <QuantityStepper
                      size="sm"
                      value={line.quantity}
                      max={MAX_QUANTITY}
                      onChange={(q) => setQuantity(line.productId, q)}
                      label={`Quantity of ${line.name}`}
                    />
                    <Typography sx={{ fontSize: 14 }}>{format(line.unitPrice * line.quantity)}</Typography>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>

          <Box sx={{ px: 3, pt: 2.5, pb: 3, borderTop: `1px solid ${brand.stone}` }}>
            <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <Typography sx={{ fontSize: 14 }}>Subtotal</Typography>
              <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 26 }}>
                {format(bagSubtotal(items))}
              </Typography>
            </Box>
            <Typography sx={{ fontSize: 12, color: brand.muted, mt: 0.5 }}>
              Delivery calculated at checkout. Nothing is charged online.
            </Typography>
            <Button variant="contained" fullWidth component={NextLink} href="/cart" sx={{ mt: 2.5 }}>
              Checkout
            </Button>
            <Box sx={{ textAlign: "center", mt: 1.5 }}>
              <Button variant="text" onClick={close} sx={{ fontSize: 10 }}>
                Continue shopping
              </Button>
            </Box>
          </Box>
        </>
      )}
    </Drawer>
  );
};
