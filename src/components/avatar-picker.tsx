"use client";

import { useState, useTransition } from "react";
import { FxImg } from "./fx-img";
import { chooseAvatarAction } from "@/lib/actions/account";

export function AvatarPicker({ current, avatars }: { current: string; avatars: string[] }) {
  const [selected, setSelected] = useState(current);
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-12">
      {avatars.map((src, index) => {
        const chosen = selected === src;
        return (
          <button
            key={src}
            type="button"
            aria-pressed={chosen}
            aria-label={`Picture ${index + 1}`}
            disabled={pending}
            className={`overflow-hidden rounded-lg border ${chosen ? "border-accent" : "border-line"}`}
            onClick={() => {
              setSelected(src);
              start(() => chooseAvatarAction(src));
            }}
          >
            <FxImg src={src} alt="" width={40} height={40} className="block size-full" />
          </button>
        );
      })}
    </div>
  );
}
