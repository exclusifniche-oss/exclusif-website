"use client";

import type { PropsWithChildren } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { AppThemeProvider } from "@/providers/theme-provider";
import { QueryProvider } from "@/providers/query-provider";
import { StoreHydrator } from "@/components/store-hydrator";

export const AppProviders = ({ children }: PropsWithChildren) => (
  <AppRouterCacheProvider>
    <QueryProvider>
      <AppThemeProvider>
        <StoreHydrator />
        {children}
      </AppThemeProvider>
    </QueryProvider>
  </AppRouterCacheProvider>
);
