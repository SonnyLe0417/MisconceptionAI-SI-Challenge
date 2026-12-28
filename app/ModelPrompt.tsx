"use client";

import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useLanguage } from "./locale";

export function Prompt({ children, changed, matched, retry, reflection }: {
  children: ReactNode;
  changed: boolean;
  matched: boolean;
  retry: string;
  reflection: string;
}) {
  const { l } = useLanguage();
  const [checked, check] = useState(false);
  return <>
    <div className="visual-board" onChangeCapture={() => check(false)} onClickCapture={() => check(false)}>
      {children}
    </div>
    <button className="visual-check" type="button" disabled={!changed} onClick={() => check(true)}>
      <Check aria-hidden="true" /> {l("Check model", "Revisar modelo")}
    </button>
    <p aria-live="polite" className="visual-response" data-matched={matched}>
      {checked && (matched ? reflection : retry)}
    </p>
  </>;
}

