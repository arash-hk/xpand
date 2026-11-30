"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check, LoaderCircle, MessageSquareText, MoonStar } from "lucide-react";
import { buttonCls } from "@/components/styles";
import { remindMemberAction, runJobsAction, type RunState } from "./actions";

export function RunJobs() {
  const [state, action, pending] = useActionState<RunState, FormData>(runJobsAction, undefined);
  const r = state?.result;
  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <button className={buttonCls("secondary")} disabled={pending} title="همان کاری که هر شب خودکار انجام می‌شود">
        {pending ? <LoaderCircle className="animate-spin" /> : <MoonStar />}
        اجرای کارهای شبانه
      </button>
      {r && (
        <span className="text-xs text-success">
          {r.overdue.toLocaleString("fa-IR")} معوق جدید · {r.lateFees.toLocaleString("fa-IR")} جریمه به‌روز · {r.reminders.toLocaleString("fa-IR")} یادآوری
          {r.drafts != null && ` · ${r.drafts.toLocaleString("fa-IR")} پیش‌نویس`}
        </span>
      )}
    </form>
  );
}

function SendButton({ sentToday }: { sentToday: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className={buttonCls("secondary", "sm")} disabled={pending || sentToday} title={sentToday ? "امروز پیامک فرستاده شده" : undefined}>
      {pending ? <LoaderCircle className="animate-spin" /> : sentToday ? <Check /> : <MessageSquareText />}
      {sentToday ? "ارسال شد" : "پیامک"}
    </button>
  );
}

export function RemindButton({ userId, sentToday }: { userId: string; sentToday: boolean }) {
  return (
    <form action={remindMemberAction.bind(null, userId)}>
      <SendButton sentToday={sentToday} />
    </form>
  );
}
