import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";

export type EnquiryPayload = {
  name: string;
  email?: string;
  phone?: string;
  subject?: string;
  message: string;
};

export const enquiryService = {
  /** The contact form. `guard` carries the honeypot fields (components/bot-guard). */
  create(payload: EnquiryPayload, guard?: Record<string, string | number>) {
    return apiClient.post<{ success: boolean }>(API_ENDPOINTS.enquiries.create, {
      ...payload,
      ...(guard ?? {}),
    });
  },
};
