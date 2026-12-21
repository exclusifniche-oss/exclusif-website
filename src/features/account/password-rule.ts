export const PASSWORD_RULE = "At least 8 characters, with a capital, a small letter and a number.";

/**
 * The server's rule (HawiliERP's customer requests: min 8, mixed case,
 * a number), checked here first so the form can say what is missing.
 */
export const passwordProblem = (password: string): string | null => {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) return "Use both capital and small letters.";
  if (!/\d/.test(password)) return "Add at least one number.";
  return null;
};
