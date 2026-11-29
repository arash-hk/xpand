import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "ورود | اکسپند" };

export default function LoginPage() {
  const demo = (process.env.SMS_PROVIDER ?? "mock") === "mock";
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-xl font-bold text-brand-700">ورود به اکسپند</h1>
        <p className="mb-6 text-sm text-brand-500">با شماره موبایل ثبت‌شده وارد شوید.</p>
        <Suspense>
          <AlreadySignedIn />
        </Suspense>
        <LoginForm demo={demo} />
      </div>
    </main>
  );
}

/** Signed-in visitors skip the form. */
async function AlreadySignedIn() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return null;
}
