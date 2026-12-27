import axios, { AxiosError } from "axios";
import { API_BASE_URL, API_TIMEOUT_MS } from "@/services/api/config";
import { resolveMediaUrlsDeep } from "@/services/api/media-url";
import type { ApiRequestOptions } from "@/services/api/types";
import { demoTransport } from "@/lib/server/demo/demo-transport";

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  withCredentials: true,
});

axiosClient.interceptors.request.use(async (config) => {
  try {
    if (typeof window !== "undefined") {
      config.headers.set("X-Storefront-Host", window.location.host);
    } else {
      const { headers } = await import("next/headers");
      const incoming = await headers();
      const host =
        incoming.get("x-forwarded-host") ?? incoming.get("host") ?? "";
      if (host) config.headers.set("X-Storefront-Host", host);
    }
  } catch {}

  return config;
});

export class ApiError extends Error {
  fieldErrors?: Record<string, string[]>;
  status?: number;
  code?: string;
  details?: Record<string, unknown>;
  /** Seconds to wait before asking again, from a 429's Retry-After. */
  retryAfter?: number;

  constructor(
    message: string,
    fieldErrors?: Record<string, string[]>,
    status?: number,
    code?: string,
    details?: Record<string, unknown>,
    retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.fieldErrors = fieldErrors;
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

const serializeBody = (body?: unknown): BodyInit | undefined => {
  if (body === undefined) return undefined;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return body;
  }
  return JSON.stringify(body);
};

export const apiClient = {
  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const { query, timeoutMs = API_TIMEOUT_MS, headers, ...init } = options;
    const method = (init.method ?? "GET").toUpperCase();

    const isFormData =
      typeof FormData !== "undefined" && init.body instanceof FormData;
    const mergedHeaders: Record<string, string> = {};
    Object.entries(headers ?? {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        mergedHeaders[key] = String(value);
      }
    });

    if (!isFormData && !mergedHeaders["Content-Type"]) {
      mergedHeaders["Content-Type"] = "application/json";
    }

    if (!mergedHeaders["Accept"]) {
      mergedHeaders["Accept"] = "application/json";
    }

    const demo = demoTransport();
    if (demo) {
      const parsedBody =
        typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      const answer = demo(method, path, (query ?? {}) as Record<string, unknown>, parsedBody);
      if (answer) {
        if (answer.status >= 400) {
          const errorBody = answer.body as {
            message?: string;
            errors?: Record<string, string[]>;
            code?: string;
          };
          throw new ApiError(
            errorBody.message ?? "Request failed",
            errorBody.errors,
            answer.status,
            errorBody.code,
          );
        }
        return resolveMediaUrlsDeep(answer.body as T);
      }
    }

    const execute = async () => {
      const response = await axiosClient.request<T>({
        url: path,
        method: method as ApiRequestOptions["method"],
        params: query,
        headers: mergedHeaders,
        data: init.body,
        timeout: timeoutMs,
        // A cancelled query (TanStack's signal) stops its request too.
        signal: init.signal ?? undefined,
      });

      return resolveMediaUrlsDeep(response.data);
    };

    try {
      return await execute();
    } catch (error) {
      const axiosError = error as AxiosError<{
        error?: string;
        message?: string;
        errors?: Record<string, string[]>;
        code?: string;
      }>;

      const validationErrors = axiosError.response?.data?.errors;
      const validationMessage = validationErrors
        ? Object.values(validationErrors).flat().join(" ")
        : undefined;

      const message =
        validationMessage ||
        axiosError.response?.data?.message ||
        axiosError.response?.data?.error ||
        axiosError.message ||
        "Request failed";
      const retryAfter = Number(axiosError.response?.headers?.["retry-after"]);
      throw new ApiError(
        message,
        validationErrors,
        axiosError.response?.status,
        axiosError.response?.data?.code,
        axiosError.response?.data as Record<string, unknown> | undefined,
        Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter : undefined,
      );
    }
  },

  get<T>(path: string, options?: Omit<ApiRequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "GET" });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ) {
    return this.request<T>(path, {
      ...options,
      method: "POST",
      body: serializeBody(body),
    });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ) {
    return this.request<T>(path, {
      ...options,
      method: "PUT",
      body: serializeBody(body),
    });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ) {
    return this.request<T>(path, {
      ...options,
      method: "PATCH",
      body: serializeBody(body),
    });
  },

  delete<T>(path: string, options?: Omit<ApiRequestOptions, "method">) {
    return this.request<T>(path, {
      ...options,
      method: "DELETE",
    });
  },
};
