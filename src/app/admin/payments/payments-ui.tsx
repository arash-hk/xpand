"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, LoaderCircle, X } from "lucide-react";
import type { FormState } from "@/lib/forms";
import { buttonCls, inputCls } from "@/components/styles";
import { confirmAction, rejectAction } from "./actions";

function ConfirmBtn() {
  const { pending } = useFormStatus();
  return (
    <button className={buttonCls("primary", "sm")} disabled={pending}>
      {pending ? <LoaderCircle className="animate-spin" /> : <Check />} تأیید
    </button>
  );
}

/** Confirm or reject a member-reported payment after checking the bank. */
export function ReviewPayment({ id }: { id: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [state, reject, pending] = useActionState<FormState, FormData>(rejectAction.bind(null, id), undefined);
  if (rejecting) {
    return (
      <form action={reject} className="flex min-w-64 items-center gap-1.5">
        <input name="reason" required autoFocus placeholder="دلیل رد، مثلاً واریز پیدا نشد" className={`${inputCls} h-8 text-xs`} />
        <button className={buttonCls("danger", "sm")} disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : "رد"}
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
      <form action={confirmAction.bind(null, id)}>
        <ConfirmBtn />
      </form>
    </div>
  );
}
