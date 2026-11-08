"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionResult } from "@/lib/types";
import { cn } from "./ui";

const INITIAL: ActionResult = { ok: true };

type Props = {
  action: (formData: FormData) => Promise<ActionResult | void>;
  children: React.ReactNode;
  className?: string;
  /** Clear the form after a successful submit (comments, suggestions, etc.). */
  resetOnSuccess?: boolean;
  /** Hide the inline error line for tiny icon-only forms. */
  hideError?: boolean;
};

/**
 * Thin client wrapper that gives every server-action form an inline error
 * message and a pending state, without each page re-implementing it.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  hideError = false,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (_previous: ActionResult, formData: FormData): Promise<ActionResult> => {
      const result = await action(formData);
      return result ?? { ok: true };
    },
    INITIAL,
  );

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      action={formAction}
      aria-busy={pending}
      className={cn(pending && "opacity-80", className)}
    >
      {children}
      {!hideError && state.error ? (
        <p role="alert" className="mt-1.5 w-full text-xs font-medium text-rose-600">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
