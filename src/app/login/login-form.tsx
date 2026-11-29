"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { btnCls, btnGhostCls, inputCls } from "@/components/styles";

export function LoginForm({ demo }: { demo: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { step: "mobile" });

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.step === "mobile" ? (
        <>
          <label className="block text-sm" htmlFor="mobile">
            <span className="mb-1 block text-brand-600">شماره موبایل</span>
            <input
              id="mobile"
              name="mobile"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder="09xxxxxxxxx"
              defaultValue={state.mobile}
              className={`${inputCls} text-left`}
              autoFocus
            />
          </label>
          <button name="intent" value="send" className={`${btnCls} w-full`} disabled={pending}>
            {pending ? "در حال ارسال…" : "دریافت کد ورود"}
          </button>
        </>
      ) : (
        <>
          <input type="hidden" name="mobile" value={state.mobile} />
          <p className="text-sm text-brand-500">
            کد ارسال‌شده به <span dir="ltr">{state.mobile}</span> را وارد کنید.
          </p>
          <label className="block text-sm" htmlFor="code">
            <span className="mb-1 block text-brand-600">کد ۵ رقمی</span>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={5}
              className={`${inputCls} text-center text-lg tracking-[0.5em]`}
              autoFocus
            />
          </label>
          <button name="intent" value="verify" className={`${btnCls} w-full`} disabled={pending}>
            {pending ? "در حال بررسی…" : "ورود"}
          </button>
          <div className="flex gap-2">
            <button name="intent" value="resend" className={`${btnGhostCls} flex-1`} disabled={pending}>
              ارسال دوباره
            </button>
            <button type="button" className={`${btnGhostCls} flex-1`} onClick={() => window.location.reload()}>
              تغییر شماره
            </button>
          </div>
        </>
      )}
      {state.info && !state.error && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{state.info}</p>}
      {state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{state.error}</p>}
      {demo && (
        <p className="rounded-xl bg-brand-50 p-3 text-xs leading-6 text-brand-600">
          حالت دمو: پیامک واقعی ارسال نمی‌شود. کد در صفحه‌ی «پیامک‌ها»ی ادمین و ترمینال سرور دیده می‌شود.
          <br />
          سوپر ادمین <span dir="ltr">09120000000</span> · ادمین شعبه <span dir="ltr">09120000001</span>
        </p>
      )}
    </form>
  );
}
