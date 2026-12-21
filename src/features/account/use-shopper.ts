"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { accountService, type Shopper } from "@/services/account/account.service";

/** Who is signed in at this shop — one query the header, the bag and the account pages share. */
export const SHOPPER_KEY = ["shopper"] as const;

export const useShopper = () =>
  useQuery({
    queryKey: SHOPPER_KEY,
    queryFn: () => accountService.current(),
    staleTime: 60_000,
  });

/** After signing in or out: what the shop now knows, everywhere at once. */
export const useSetShopper = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (shopper: Shopper | null) => {
      queryClient.setQueryData(SHOPPER_KEY, shopper);
      // Their details and orders belong to the previous person, if any.
      queryClient.removeQueries({ queryKey: ["account"] });
    },
    [queryClient],
  );
};

/**
 * Leave a signed-in page for the home page once the shopper has signed out
 * or deleted their account. The shop forgets them only as this page goes:
 * forgotten first, the page's own signed-in-only guard would send them to
 * sign in instead of home.
 */
export const useLeaveForHome = () => {
  const router = useRouter();
  const setShopper = useSetShopper();
  const leaving = useRef(false);

  useEffect(
    () => () => {
      if (leaving.current) setShopper(null);
    },
    [setShopper],
  );

  return useCallback(() => {
    leaving.current = true;
    router.replace("/");
  }, [router]);
};
