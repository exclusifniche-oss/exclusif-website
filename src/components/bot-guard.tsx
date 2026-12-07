"use client";

import { useCallback, useRef, useState } from "react";

const DECOY_FIELD = "referralNote";
const ELAPSED_FIELD = "formElapsedMs";

export type BotGuardPayload = Record<string, string | number>;

export const useBotGuard = () => {
  const [decoy, setDecoy] = useState("");
  const openedAt = useRef(Date.now());

  const payload = useCallback(
    (): BotGuardPayload => ({
      [DECOY_FIELD]: decoy,
      [ELAPSED_FIELD]: Date.now() - openedAt.current,
    }),
    [decoy],
  );

  return { decoy, setDecoy, payload };
};

export const BotGuardField = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => (
  <input
    type="text"
    name={DECOY_FIELD}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    tabIndex={-1}
    autoComplete="off"
    aria-hidden
    // readOnly + these hints stop browser autofill / password managers from
    // writing the saved email/username into this (first) hidden field, which
    // would otherwise trip the honeypot and reject genuine sign-ups. Real
    // humans never reach it (off-screen, tabIndex -1); spam bots that inject
    // values still trip it, and the timing check stays in force.
    readOnly
    data-lpignore="true"
    data-1p-ignore=""
    data-bwignore=""
    data-form-type="other"
    style={{
      position: "absolute",
      left: -9999,
      width: 1,
      height: 1,
      opacity: 0,
    }}
  />
);
