import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";

export const newsletterService = {
  subscribe(email: string, guard?: Record<string, string | number>) {
    return apiClient.post<{ success: boolean }>(API_ENDPOINTS.newsletter.subscribe, {
      email,
      ...(guard ?? {}),
    });
  },

  /** The one-click way out, from the link in the subscriber's email. */
  unsubscribe(token: string) {
    return apiClient.post<{ unsubscribed: boolean }>(API_ENDPOINTS.newsletter.unsubscribe, {
      token,
    });
  },
};
