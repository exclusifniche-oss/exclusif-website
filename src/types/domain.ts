export type EntityId = string;

export type AuthUser = {
  id: EntityId;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
  organization: { id: number; name: string; slug: string } | null;
  enabledModules: string[] | null;
  scopes?: { outletIds: number[]; storeIds: number[] };
  subscription: {
    plan: string;
    status: string;
    startsAt: string | null;
    endsAt: string | null;
  } | null;
};

export type AuthSession = {
  user: AuthUser;
  authenticatedAt: string;
};

export type Organization = {
  id: number;
  name: string;
  slug: string;
  domain: string | null;
  isProvisioned: boolean;
};

export type Subscription = {
  id: number;
  plan: string;
  status: "active" | "suspended" | "cancelled";
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  months?: number | null;
  graceDays?: number;
  monthlyTotal?: number | null;
  daysRemaining?: number | null;
  modules?: Array<{ moduleKey: string; monthlyRate: number }>;
  packages?: Array<{ packageKey: string; monthlyRate: number }>;
  features?: Array<{
    featureKey: string;
    quantity: number;
    monthlyRate: number;
  }>;
};
