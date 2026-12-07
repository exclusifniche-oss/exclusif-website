"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

type Gtag = (...args: unknown[]) => void;

export const AnalyticsPageViews = ({
  measurementId,
}: {
  measurementId: string;
}) => {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    if (!gtag) return;
    gtag("event", "page_view", {
      send_to: measurementId,
      page_location: window.location.origin + window.location.pathname,
      page_path: window.location.pathname,
      page_title: document.title,
    });
  }, [pathname, measurementId]);

  return null;
};
