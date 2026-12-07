import { API_ORIGIN } from "@/services/api/config";

const BACKEND_STORAGE_URL = /^https?:\/\/[^/]+\/storage\//i;

const API_STORAGE_PREFIX = `${API_ORIGIN.replace(/\/+$/, "")}/storage/`;

export const resolveMediaUrl = (value: string): string =>
  BACKEND_STORAGE_URL.test(value)
    ? value.replace(BACKEND_STORAGE_URL, API_STORAGE_PREFIX)
    : value;

export const resolveMediaUrlsDeep = <T>(value: T): T => {
  if (typeof value === "string") {
    return resolveMediaUrl(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveMediaUrlsDeep(item)) as T;
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = resolveMediaUrlsDeep(item);
    }
    return result as T;
  }
  return value;
};
