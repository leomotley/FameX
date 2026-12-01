"use client";

import { useEffect, useState } from "react";
import { canTypeInt, clampInt, digitsOnly } from "@/lib/format";
import { TextInput } from "./ui/field";

export function QuantityInput({
  name = "quantity",
  value,
  min,
  max,
  onChange,
  invalid,
}: {
  name?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  invalid?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const minimum = Math.max(0, min);
  const maximum = Math.max(minimum, max);
  const safeValue = Number.isSafeInteger(value) ? value : minimum;

  useEffect(() => {
    setDraft(null);
  }, [safeValue]);

  return (
    <TextInput
      name={name}
      inputMode="numeric"
      autoComplete="off"
      value={draft ?? String(safeValue)}
      onFocus={() => setDraft(String(safeValue))}
      onChange={(event) => {
        const raw = digitsOnly(event.target.value);
        if (!canTypeInt(raw, minimum, maximum)) return;
        setDraft(raw);
        if (raw !== "") {
          const next = Number(raw);
          if (Number.isSafeInteger(next) && next >= minimum && next <= maximum) onChange(next);
        }
      }}
      onBlur={() => {
        const next = clampInt(draft ?? String(safeValue), minimum, maximum);
        onChange(next);
        setDraft(null);
      }}
      invalid={invalid}
      aria-invalid={invalid}
    />
  );
}
