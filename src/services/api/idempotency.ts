const pendingKeys = new Map<string, string>();

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export const withIdempotency = async <T>(
  scope: string,
  payload: unknown,
  send: (headers: Record<string, string>) => Promise<T>,
): Promise<T> => {
  const signature = `${scope}:${JSON.stringify(payload)}`;
  const key = pendingKeys.get(signature) ?? newKey();
  pendingKeys.set(signature, key);

  const result = await send({ "Idempotency-Key": key });
  pendingKeys.delete(signature);

  return result;
};
