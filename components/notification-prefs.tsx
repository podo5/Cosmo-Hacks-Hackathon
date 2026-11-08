"use client";

import { useEffect, useState } from "react";

const KEY = "cc-notif-prefs";

const GROUPS = [
  { key: "membership", label: "Club memberships" },
  { key: "events", label: "Events & reminders" },
  { key: "messages", label: "Direct messages" },
  { key: "teams", label: "Team applications" },
  { key: "council", label: "Council updates" },
] as const;

type Prefs = Record<string, boolean>;

const DEFAULTS: Prefs = {
  membership: true,
  events: true,
  messages: true,
  teams: true,
  council: true,
};

export function NotificationPrefs() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {
      // Keep the defaults if storage is unavailable.
    }
  }, []);

  function toggle(key: string) {
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
    setSaved(false);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  return (
    <details className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-bold text-slate-600">Notification preferences</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {GROUPS.map((group) => (
          <label key={group.key} className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={prefs[group.key] ?? true}
              onChange={() => toggle(group.key)}
              className="h-4 w-4 rounded border-slate-300"
            />
            {group.label}
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
        >
          Save preferences
        </button>
        {saved && <span className="text-xs font-semibold text-emerald-600">Saved on this device.</span>}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        Demo preference — stored locally in your browser. All notifications still appear in the list.
      </p>
    </details>
  );
}
