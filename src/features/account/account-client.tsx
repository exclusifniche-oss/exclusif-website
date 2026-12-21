"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ArrowRightIcon, PackageIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { Panel } from "@/features/account/account-ui";
import { orderStatusLabel, orderDate } from "@/features/account/order-words";
import { useLeaveForHome, useShopper } from "@/features/account/use-shopper";
import { useMoney } from "@/hooks/use-currency-store";
import { accountService } from "@/services/account/account.service";
import { brand, fonts } from "@/theme/tokens";

const PAGE_SIZE = 10;

/** Signed-in pages send a stranger to sign in, and back here afterwards. */
export const useSignedInOnly = (here: string) => {
  const router = useRouter();
  const shopper = useShopper();
  const stranger = shopper.isSuccess && shopper.data === null;
  useEffect(() => {
    if (stranger) router.replace(`/login?next=${encodeURIComponent(here)}`);
  }, [stranger, router, here]);
  return shopper.data ?? null;
};

export const AccountLoading = () => (
  <Frame sx={{ py: { xs: 10, md: 14 } }}>
    <Typography sx={{ color: brand.muted }}>Opening your account…</Typography>
  </Frame>
);

const Orders = () => {
  const { format } = useMoney();
  const orders = useInfiniteQuery({
    queryKey: ["account", "orders"],
    queryFn: ({ pageParam }) => accountService.orders(pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.pageSize < last.count ? last.page + 1 : undefined),
  });
  const list = orders.data?.pages.flatMap((page) => page.orders) ?? [];
  const count = orders.data?.pages[0]?.count ?? 0;

  return (
    <Panel title="Your orders" aside={count ? <Typography sx={{ fontSize: 13, color: brand.muted }}>{count}</Typography> : null}>
      {orders.isPending ? (
        <Typography sx={{ color: brand.muted, fontSize: 14 }}>Loading your orders…</Typography>
      ) : orders.isError ? (
        <Typography role="alert" sx={{ color: brand.error, fontSize: 14 }}>
          We could not load your orders just now. Please try again in a moment.
        </Typography>
      ) : list.length === 0 ? (
        <Box sx={{ display: "grid", gap: 2, justifyItems: "start" }}>
          <Typography sx={{ color: brand.muted, fontSize: 15 }}>No orders yet. When you order while signed in, it appears here.</Typography>
          <Button component={NextLink} href="/shop" variant="outlined">
            Discover fragrances
          </Button>
        </Box>
      ) : (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderTop: `1px solid ${brand.stone}` }}>
          {list.map((order) => (
            <Box component="li" key={order.id} sx={{ borderBottom: `1px solid ${brand.stone}` }}>
              <Box
                component={NextLink}
                href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "auto 1fr auto", sm: "auto 1fr auto auto" },
                  alignItems: "center",
                  gap: { xs: 1.5, sm: 3 },
                  py: 2.25,
                  "&:hover .go": { transform: "translateX(3px)" },
                }}
              >
                <PackageIcon size={18} strokeWidth={1.5} color={brand.cognac} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{order.orderNumber}</Typography>
                  <Typography sx={{ fontSize: 13, color: brand.muted }}>
                    {orderDate(order.createdAt)} · {order.items.length} item{order.items.length === 1 ? "" : "s"} · {orderStatusLabel(order.status)}
                  </Typography>
                </Box>
                <Typography sx={{ fontSize: 15, display: { xs: "none", sm: "block" } }}>{format(order.totalAmount)}</Typography>
                <Box className="go" sx={{ display: "flex", transition: "transform .2s" }}>
                  <ArrowRightIcon size={16} strokeWidth={1.5} />
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      )}
      {orders.hasNextPage ? (
        <Button sx={{ mt: 3 }} variant="outlined" onClick={() => orders.fetchNextPage()} disabled={orders.isFetchingNextPage}>
          {orders.isFetchingNextPage ? "Loading…" : "Show older orders"}
        </Button>
      ) : null}
    </Panel>
  );
};

export const AccountClient = () => {
  const shopper = useSignedInOnly("/account");
  const leaveForHome = useLeaveForHome();
  const signOut = useMutation({
    mutationFn: () => accountService.signOut(),
    onSettled: leaveForHome,
  });

  if (!shopper) return <AccountLoading />;

  const firstName = shopper.name.trim().split(/\s+/)[0] ?? "";

  return (
    <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
      <Eyebrow>Your account</Eyebrow>
      <Box sx={{ mt: 2, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 3, flexWrap: "wrap" }}>
        <Typography variant="h1" sx={{ fontSize: { xs: 40, md: 56 }, lineHeight: 1.05 }}>
          {firstName ? `Welcome, ${firstName}.` : "Welcome."}
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
          <Button component={NextLink} href="/account/settings" variant="outlined">
            Your details
          </Button>
          <Button variant="text" onClick={() => signOut.mutate()} disabled={signOut.isPending} sx={{ color: brand.muted }}>
            {signOut.isPending ? "Signing out…" : "Sign out"}
          </Button>
        </Box>
      </Box>
      <Typography sx={{ mt: 1.5, color: brand.muted, fontSize: 14 }}>{shopper.email}</Typography>

      <Box sx={{ mt: { xs: 5, md: 7 }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.6fr 1fr" }, gap: { xs: 3, md: 4 }, alignItems: "start" }}>
        <Orders />
        <Box sx={{ border: `1px solid ${brand.stone}`, p: { xs: 3, md: 4 } }}>
          <Typography sx={{ fontFamily: fonts.heading, fontSize: 24, lineHeight: 1.15 }}>Questions about an order?</Typography>
          <Typography sx={{ mt: 1.5, color: brand.muted, fontSize: 14, lineHeight: 1.7 }}>
            We confirm every order by phone or WhatsApp. If anything is unclear, write to us and quote the order number.
          </Typography>
          <Button component={NextLink} href="/contact" variant="text" sx={{ mt: 2, px: 0, color: brand.ink }}>
            Contact us
          </Button>
        </Box>
      </Box>
    </Frame>
  );
};
