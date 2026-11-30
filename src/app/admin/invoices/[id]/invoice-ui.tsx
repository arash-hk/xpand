"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Ban, CircleAlert, CircleCheck, FilePen, HandCoins, LoaderCircle, Stamp, Trash2 } from "lucide-react";
import type { FormState } from "@/lib/forms";
import { buttonCls, inputCls } from "@/components/styles";
import { approveOneAction, removeItemAction, voidAction, waiveAction } from "../actions";

function Pending({ children, icon, variant = "primary" }: { children: React.ReactNode; icon: React.ReactNode; variant?: "primary" | "secondary" | "danger" }) {
  const { pending } = useFormStatus();
  return (
    <button className={buttonCls(variant)} disabled={pending}>
      {pending ? <LoaderCircle className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function ApproveButton({ id }: { id: string }) {
  return (
    <form action={approveOneAction.bind(null, id)}>
      <Pending icon={<Stamp />}>تأیید و صدور</Pending>
    </form>
  );
}

export function RemoveItemButton({ id }: { id: string }) {
  return (
    <form action={removeItemAction.bind(null, id)}>
      <button aria-label="حذف آیتم" className="rounded-lg p-1.5 text-ink-3 hover:bg-danger-bg hover:text-danger">
        <Trash2 className="size-4" />
      </button>
    </form>
  );
}

/** Cancel, or cancel and reopen as a corrective draft. Both need a reason for the audit log. */
export function VoidForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(voidAction.bind(null, id), undefined);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonCls("secondary")}>
        <FilePen /> اصلاح یا ابطال
      </button>
    );
  }
  return (
    <form action={action} className="w-full rounded-card border border-line bg-surface p-4 shadow-card sm:w-96">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-2">دلیل (در لاگ ثبت می‌شود)</span>
        <textarea name="reason" rows={2} required className={`${inputCls} h-auto py-2`} placeholder="مثلاً مبلغ اجاره اشتباه وارد شده" />
      </label>
      {state?.fieldErrors?.reason && <p className="mt-1 text-xs text-danger">{state.fieldErrors.reason}</p>}
      {state?.error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-danger">
          <CircleAlert className="size-3.5" /> {state.error}
        </p>
      )}
      {state?.ok && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-success">
          <CircleCheck className="size-3.5" /> {state.ok}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button name="mode" value="reissue" className={buttonCls("primary", "sm")} disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <FilePen />} ابطال و صدور اصلاحیه
        </button>
        <button name="mode" value="void" className={buttonCls("danger", "sm")} disabled={pending}>
          <Ban /> فقط ابطال
        </button>
        <button type="button" onClick={() => setOpen(false)} className={buttonCls("ghost", "sm")}>
          انصراف
        </button>
      </div>
    </form>
  );
}

/** Forgive the late fee with a reason (logged); the nightly job then leaves this invoice alone. */
export function WaiveForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(waiveAction.bind(null, id), undefined);
  if (state?.ok) return <p className="mt-3 flex items-center gap-1.5 text-xs text-success"><CircleCheck className="size-3.5" /> {state.ok}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${buttonCls("ghost", "sm")} mt-3 w-full text-danger`}>
        <HandCoins /> بخشش جریمه
      </button>
    );
  }
  return (
    <form action={action} className="mt-3 space-y-2">
      <textarea name="reason" rows={2} required placeholder="دلیل بخشش (در لاگ ثبت می‌شود)" className={`${inputCls} h-auto py-2 text-xs`} />
      {(state?.fieldErrors?.reason || state?.error) && <p className="text-xs text-danger">{state?.fieldErrors?.reason ?? state?.error}</p>}
      <div className="flex gap-2">
        <button className={buttonCls("danger", "sm")} disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <HandCoins />} بخشیدن
        </button>
        <button type="button" onClick={() => setOpen(false)} className={buttonCls("ghost", "sm")}>انصراف</button>
      </div>
    </form>
  );
}
