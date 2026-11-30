"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { CircleCheck, CircleAlert, LoaderCircle, Sparkles, Stamp } from "lucide-react";
import { buttonCls } from "@/components/styles";
import { generateDraftsAction, type GenerateState } from "./actions";

/** "Make this month's drafts" — idempotent, so it is safe to press again. */
export function GenerateDrafts({ month, label, disabledReason }: { month: string; label: string; disabledReason?: string }) {
  const [state, action, pending] = useActionState<GenerateState, FormData>(generateDraftsAction, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="month" value={month} />
      <button className={buttonCls("secondary")} disabled={pending || !!disabledReason} title={disabledReason}>
        {pending ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
        ساخت پیش‌نویس‌های {label}
      </button>
      {(state?.ok || state?.error || disabledReason) && (
        <span className={`flex items-center gap-1 text-xs ${state?.error ? "text-danger" : state?.ok ? "text-success" : "text-ink-3"}`}>
          {state?.error ? <CircleAlert className="size-3.5" /> : state?.ok ? <CircleCheck className="size-3.5" /> : null}
          {state?.error ?? state?.ok ?? disabledReason}
        </span>
      )}
    </form>
  );
}

/** Header checkbox that ticks every row checkbox in its form. */
export function SelectAll({ count }: { count: number }) {
  const [on, setOn] = useState(false);
  return (
    <input
      type="checkbox"
      aria-label="انتخاب همه"
      checked={on}
      disabled={!count}
      onChange={(e) => {
        setOn(e.target.checked);
        e.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.target.checked));
        e.currentTarget.form?.dispatchEvent(new Event("change", { bubbles: true }));
      }}
      className="size-4 accent-brand-600"
    />
  );
}

/** Approve button that shows how many drafts are ticked. */
export function ApproveSelected() {
  const [n, setN] = useState(0);
  const { pending } = useFormStatus();
  return (
    <span
      ref={(el) => {
        const form = el?.closest("form");
        if (!form) return;
        const update = () => setN(form.querySelectorAll('input[name="ids"]:checked').length);
        form.addEventListener("change", update);
        return () => form.removeEventListener("change", update);
      }}
      className="flex items-center gap-3"
    >
      <span className="text-xs text-ink-3">{n ? `${n.toLocaleString("fa-IR")} پیش‌نویس انتخاب شده` : "پیش‌نویس‌ها را تیک بزنید"}</span>
      <button className={buttonCls("primary", "sm")} disabled={!n || pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : <Stamp />}
        تأیید و صدور
      </button>
    </span>
  );
}
