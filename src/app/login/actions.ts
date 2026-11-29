"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { homeFor } from "@/lib/auth";
import { FieldError, mobile as readMobile } from "@/lib/forms";
import { toLatinDigits } from "@/lib/jalali";
import { requestOtp, verifyOtp } from "@/lib/otp";
import { createSession, deleteSession } from "@/lib/session";

export type LoginState = { step: "mobile" | "code"; mobile?: string; error?: string; info?: string };

export async function loginAction(prev: LoginState, fd: FormData): Promise<LoginState> {
  const intent = fd.get("intent");

  if (intent === "send" || intent === "resend") {
    let m: string;
    try {
      m = readMobile(fd);
    } catch (e) {
      return { step: "mobile", error: e instanceof FieldError ? e.message : "خطا" };
    }
    const r = await requestOtp(m);
    if (!r.ok) return { step: intent === "resend" ? "code" : "mobile", mobile: m, error: r.error };
    return { step: "code", mobile: m, info: "اگر این شماره عضو اکسپند باشد، کد ورود پیامک شد." };
  }

  if (intent === "verify") {
    const m = String(fd.get("mobile") ?? "");
    const code = toLatinDigits(String(fd.get("code") ?? "")).replace(/\s/g, "");
    if (!/^\d{5}$/.test(code)) return { step: "code", mobile: m, error: "کد ۵ رقمی را وارد کنید." };
    const userId = await verifyOtp(m, code);
    if (!userId) return { step: "code", mobile: m, error: "کد اشتباه است یا منقضی شده." };
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
    await createSession(userId);
    redirect(homeFor(user.role));
  }

  return { step: "mobile" };
}

export async function logoutAction() {
  await deleteSession();
  redirect("/login");
}
