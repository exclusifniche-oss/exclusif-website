import { ApiError } from "@/services/api/client";

export const fieldErrorProps = (
  error: unknown,
  field: string,
): { error?: boolean; helperText?: string } => {
  if (error instanceof ApiError) {
    const message = error.fieldErrors?.[field]?.[0];
    if (message) return { error: true, helperText: message };
  }
  return {};
};

export const firstErrorField = (
  error: unknown,
  fields: string[],
): string | null => {
  if (error instanceof ApiError && error.fieldErrors) {
    for (const field of fields) {
      if (error.fieldErrors[field]?.length) return field;
    }
  }
  return null;
};
