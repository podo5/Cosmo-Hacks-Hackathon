"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { ActionResult } from "@/lib/types";
import { btnPrimary } from "@/components/ui";

type Props = {
  action: (formData: FormData) => Promise<ActionResult>;
  eventId: string;
  token: string;
};

/**
 * Self check-in confirmation. Uses useActionState directly (instead of
 * ActionForm) so a successful check-in can show real success feedback.
 */
export function CheckInPanel({ action, eventId, token }: Props) {
  const [state, formAction, pending] = useActionState(
    async (_previous: ActionResult, formData: FormData): Promise<ActionResult> => {
      return (await action(formData)) ?? { ok: true };
    },
    { ok: false } as ActionResult,
  );

  return (
    <form action={formAction} className="mt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="mode" value="self" />
      <button className={btnPrimary} disabled={pending}>
        <CheckCircle2 className="h-4 w-4" />
        {pending ? "Checking in…" : "Confirm check-in"}
      </button>
      {state.ok ? (
        <p role="status" className="mt-2 text-sm font-semibold text-emerald-600">
          You&apos;re checked in. Enjoy the event!
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-rose-600">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
