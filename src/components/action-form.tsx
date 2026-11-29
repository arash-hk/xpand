"use client";
// Form wrapper for Server Actions: shows field errors, a general error and a pending state.
// Fields are plain inputs; <FieldError name> reads the matching message from context.
import { createContext, startTransition, useActionState, useContext, type ReactNode } from "react";
import type { FormState } from "@/lib/forms";
import { btnCls } from "@/components/styles";

const ErrorsCtx = createContext<Record<string, string>>({});

export function ActionForm({
  action,
  submitLabel,
  children,
  className = "grid gap-4 sm:grid-cols-2",
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction} // still works before hydration; never falls back to a GET with the fields in the URL
      noValidate
      // Submitting through onSubmit (not the action prop) stops React from clearing the inputs,
      // so a validation error never wipes what the admin typed.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <ErrorsCtx value={state?.fieldErrors ?? {}}>
        <div className={className}>{children}</div>
      </ErrorsCtx>
      {state?.error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{state.ok}</p>}
      <div className="mt-6">
        <button type="submit" className={btnCls} disabled={pending}>
          {pending ? "در حال ذخیره…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function FieldError({ name }: { name: string }) {
  const msg = useContext(ErrorsCtx)[name];
  return msg ? <span className="mt-1 block text-xs text-red-700">{msg}</span> : null;
}
