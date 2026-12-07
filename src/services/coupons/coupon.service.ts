import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";

export type CouponPreview = { valid: boolean; discountAmount: number };

export const couponService = {
  /** What a code takes off this subtotal (TZS). The order re-checks it. */
  preview(code: string, subtotal: number): Promise<CouponPreview> {
    return apiClient
      .post<{ data: CouponPreview }>(API_ENDPOINTS.coupons.preview, { code, subtotal })
      .then((response) => ({
        valid: Boolean(response?.data?.valid),
        discountAmount: Number(response?.data?.discountAmount) || 0,
      }));
  },
};
