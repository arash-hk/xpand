"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { buttonCls, inputCls } from "@/components/styles";
import { useHydrated } from "@/components/use-hydrated";

export function LoginForm({ demo, master }: { demo: boolean; master?: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { step: "mobile" });
  const ready = useHydrated();

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.step === "mobile" ? (
        <>
          <label className="block text-sm" htmlFor="mobile">
            <span className="mb-1.5 block text-sm font-medium text-ink-2">شماره موبایل</span>
            <input
              id="mobile"
              name="mobile"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder="09xxxxxxxxx"
              defaultValue={state.mobile}
              className={`${inputCls} h-12 text-left text-base tracking-wide`}
              autoFocus
            />
          </label>
          <button name="intent" value="send" className={`${buttonCls("primary")} h-12 w-full`} disabled={pending || !ready}>
            {pending && <LoaderCircle className="animate-spin" />}
            {pending ? "در حال ارسال…" : "دریافت کد ورود"}
          </button>
        </>
      ) : (
        <>
          <input type="hidden" name="mobile" value={state.mobile} />
          <p className="text-sm text-ink-2">
            کد ارسال‌شده به <span dir="ltr">{state.mobile}</span> را وارد کنید.
          </p>
          <label className="block text-sm" htmlFor="code">
            <span className="mb-1.5 block text-sm font-medium text-ink-2">کد ۵ رقمی</span>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={5}
              className={`${inputCls} h-14 text-center text-2xl font-bold tracking-[0.6em]`}
              autoFocus
            />
          </label>
          <button name="intent" value="verify" className={`${buttonCls("primary")} h-12 w-full`} disabled={pending || !ready}>
            {pending && <LoaderCircle className="animate-spin" />}
            {pending ? "در حال بررسی…" : "ورود"}
          </button>
          <div className="flex gap-2">
            <button name="intent" value="resend" className={`${buttonCls("ghost")} flex-1`} disabled={pending || !ready}>
              ارسال دوباره
            </button>
            <button type="button" className={`${buttonCls("ghost")} flex-1`} onClick={() => window.location.reload()}>
              تغییر شماره
            </button>
          </div>
        </>
      )}
      {state.info && !state.error && (
        <p role="status" className="flex items-center gap-2 rounded-control bg-success-bg px-3 py-2.5 text-sm text-success">
          <CircleCheck className="size-4 shrink-0" /> {state.info}
        </p>
      )}
      {state.demoCode && state.step === "code" && (
        <p className="rounded-control border border-dashed border-copper bg-copper-soft px-3 py-2.5 text-sm text-ink">
          حالت دمو (پنل پیامکی وصل نیست): کد شما <b dir="ltr" className="font-mono text-base tracking-widest">{state.demoCode}</b>
        </p>
      )}
      {state.error && (
        <p role="alert" className="flex items-center gap-2 rounded-control bg-danger-bg px-3 py-2.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" /> {state.error}
        </p>
      )}
      {demo && (
        <p className="rounded-control border border-dashed border-line-strong bg-subtle p-3 text-xs leading-6 text-ink-2">
          حالت دمو: پیامک واقعی ارسال نمی‌شود. کد روی همین صفحه و در صفحه‌ی «پیامک‌ها»ی ادمین دیده می‌شود.
          {master && (
            <>
              <br />
              کد همگانی دمو: <b dir="ltr" className="font-mono tracking-widest text-ink">00000</b> (با هر شماره‌ی عضو کار می‌کند).
            </>
          )}
          <br />
          سوپر ادمین <span dir="ltr">09120000000</span> · ادمین شعبه <span dir="ltr">09120000001</span>
        </p>
      )}
    </form>
  );
}
