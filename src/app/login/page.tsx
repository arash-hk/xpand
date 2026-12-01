import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { masterCodeEnabled } from "@/lib/otp";
import { Logo } from "@/components/sidebar-frame";
import { LoginForm } from "./login-form";

export const metadata = { title: "ورود | اکسپند" };

export default function LoginPage() {
  const demo = (process.env.SMS_PROVIDER ?? "mock") === "mock";
  const master = masterCodeEnabled();
  return (
    <main className="grid min-h-dvh flex-1 lg:grid-cols-[1fr_minmax(420px,520px)]">
      {/* Brand panel (desktop only) */}
      <section className="relative hidden overflow-hidden bg-side p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute -top-40 -left-40 size-[520px] rounded-full bg-copper/20 blur-3xl" />
        <div aria-hidden className="absolute -right-24 -bottom-48 size-[420px] rounded-full bg-brand-600/40 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logo />
          <b className="text-lg">اکسپند</b>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-extrabold">فضای کار، قراردادها و فاکتورها، در یک‌جا.</h2>
          <p className="mt-4 text-side-text">سامانه‌ی مدیریت اعضا، فضاها و پرداخت‌های مجموعه‌ی اکسپند.</p>
        </div>
        <p className="relative text-xs text-side-muted">© اکسپند تهران</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo />
            <b className="text-lg text-ink">اکسپند</b>
          </div>
          <h1 className="text-2xl font-extrabold text-ink">ورود به پنل</h1>
          <p className="mt-1.5 mb-8 text-sm text-ink-2">با شماره موبایل ثبت‌شده‌تان وارد شوید؛ کد ورود پیامک می‌شود.</p>
          <Suspense>
            <AlreadySignedIn />
          </Suspense>
          <LoginForm demo={demo} master={master} />
        </div>
      </section>
    </main>
  );
}

/** Signed-in visitors skip the form. */
async function AlreadySignedIn() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return null;
}
