"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, LoaderCircle, X } from "lucide-react";
import type { FormState } from "@/lib/forms";
import { buttonCls, inputCls } from "@/components/styles";
import { adminCancelAction, approveBookingAction, rejectBookingAction } from "./actions";

function Submit({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "ghost" }) {
  const { pending } = useFormStatus();
  return (
    <button className={buttonCls(variant, "sm")} disabled={pending}>
      {pending && <LoaderCircle className="animate-spin" />}
      {children}
    </button>
  );
}

export function ReviewBooking({ id }: { id: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [state, reject, pending] = useActionState<FormState, FormData>(rejectBookingAction.bind(null, id), undefined);
  if (rejecting) {
    return (
      <form action={reject} className="flex min-w-60 items-center gap-1.5">
        <input name="reason" autoFocus placeholder="دلیل، مثلاً اتاق در تعمیر است" className={`${inputCls} h-8 text-xs`} />
        <button className={buttonCls("danger", "sm")} disabled={pending}>
          رد
        </button>
        <button type="button" onClick={() => setRejecting(false)} aria-label="انصراف" className="rounded-md p-1 text-ink-3 hover:bg-canvas">
          <X className="size-4" />
        </button>
        {state?.fieldErrors?.reason && <span className="text-xs text-danger">{state.fieldErrors.reason}</span>}
      </form>
    );
  }
  return (
    <div className="flex justify-end gap-1.5">
      <button type="button" onClick={() => setRejecting(true)} className={buttonCls("ghost", "sm")}>
        رد
      </button>
      <form action={approveBookingAction.bind(null, id)}>
        <Submit>
          <Check /> تأیید
        </Submit>
      </form>
    </div>
  );
}

export function AdminCancel({ id }: { id: string }) {
  return (
    <form action={adminCancelAction.bind(null, id)} onSubmit={(e) => !window.confirm("این رزرو لغو شود؟ هزینه‌اش از پیش‌نویس فاکتور حذف می‌شود.") && e.preventDefault()}>
      <Submit variant="ghost">لغو</Submit>
    </form>
  );
}
