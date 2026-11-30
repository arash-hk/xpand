"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { getCurrentUser, homeFor, VIEW_BRANCH_COOKIE } from "@/lib/auth";
import { FieldError, mobile as readMobile } from "@/lib/forms";
import { toLatinDigits } from "@/lib/jalali";
import { requestOtp, verifyOtp } from "@/lib/otp";
import { createSession, deleteSession } from "@/lib/session";

export type LoginState = { step: "mobile" | "code"; mobile?: string; error?: string; info?: string; demoCode?: string };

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
    return { step: "code", mobile: m, info: "اگر این شماره عضو اکسپند باشد، کد ورود پیامک شد.", demoCode: r.demoCode };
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
  (await cookies()).delete(VIEW_BRANCH_COOKIE);
  redirect("/login");
}

/** Super admin branch switcher: "" = all branches. */
export async function setViewBranch(branchId: string) {
  const user = await getCurrentUser();
  if (user?.role !== "SUPER_ADMIN") return;
  const jar = await cookies();
  if (!branchId) jar.delete(VIEW_BRANCH_COOKIE);
  else if (await db.branch.findUnique({ where: { id: branchId }, select: { id: true } })) {
    jar.set(VIEW_BRANCH_COOKIE, branchId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 86_400 });
  }
}
