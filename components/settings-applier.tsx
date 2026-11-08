"use client";

import { useEffect } from "react";

const BODY_CLASSES = ["high-contrast", "blind-mode", "reduced-motion", "screen-reader"] as const;
const CB_CLASSES = ["cb-protanopia", "cb-deuteranopia", "cb-tritanopia"] as const;

/**
 * Keeps the saved accessibility preferences in sync after navigation.
 * The first paint is handled by the inline script in app/layout.tsx so there is
 * no flash of the wrong theme; this only re-applies them for client-side
 * transitions and storage changes from another tab.
 */
export function SettingsApplier() {
  useEffect(() => {
    const apply = () => {
      try {
        const raw = localStorage.getItem("cc-settings");
        const s = raw ? JSON.parse(raw) : {};
        const root = document.documentElement;
        const scale = Number(s.fontScale) || 1;

        root.style.fontSize = `${scale * 100}%`;
        root.classList.toggle("dark-mode", s.mode === "dark");
        root.classList.toggle("high-contrast", Boolean(s.highContrast));
        root.classList.toggle("blind-mode", Boolean(s.blindMode));
        root.classList.toggle("reduced-motion", Boolean(s.reducedMotion));
        root.classList.toggle("screen-reader", Boolean(s.screenReader));

        const cb = String(s.colorBlind || "none");
        CB_CLASSES.forEach((name) => root.classList.remove(name));
        if (cb === "protanopia" || cb === "deuteranopia" || cb === "tritanopia") {
          root.classList.add(`cb-${cb}`);
        }
      } catch {
        // Storage can be unavailable in private mode; defaults still apply.
      }
    };

    apply();
    window.addEventListener("storage", apply);
    return () => window.removeEventListener("storage", apply);
  }, []);

  return null;
}
