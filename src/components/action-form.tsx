"use client";
// Form wrapper for Server Actions: shows field errors, a general error and a pending state.
// Fields are plain inputs; <FieldError name> reads the matching message from context.
import { createContext, startTransition, useActionState, useContext, type ReactNode } from "react";
import type { FormState } from "@/lib/forms";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { buttonCls } from "@/components/styles";
import { useHydrated } from "@/components/use-hydrated";

const ErrorsCtx = createContext<Record<string, string>>({});

export function ActionForm({
  action,
  submitLabel,
  children,
  className = "grid gap-5 sm:grid-cols-2",
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Until hydrated the button stays disabled: a pre-hydration submit would fall back to a full-page POST.
  const hydrated = useHydrated();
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
      {state?.error && (
        <p role="alert" className="mt-5 flex items-center gap-2 rounded-control bg-danger-bg px-3 py-2.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" /> {state.error}
        </p>
      )}
      {state?.ok && !pending && (
        <p role="status" className="mt-5 flex items-center gap-2 rounded-control bg-success-bg px-3 py-2.5 text-sm text-success">
          <CircleCheck className="size-4 shrink-0" /> {state.ok}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
        <button type="submit" className={buttonCls("primary")} disabled={pending || !hydrated}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? "در حال ذخیره…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function FieldError({ name }: { name: string }) {
  const msg = useContext(ErrorsCtx)[name];
  return msg ? <span className="mt-1.5 block text-xs font-medium text-danger">{msg}</span> : null;
}
