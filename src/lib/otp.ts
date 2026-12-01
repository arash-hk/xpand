// One-time login codes. Codes are hashed with AUTH_SECRET; only the latest unused code is valid.
import { createHmac, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { sendSms } from "@/lib/sms";
import { logEvent, maskMobile } from "@/lib/log";

export const OTP_TTL_SECONDS = 120;
export const OTP_RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 6;

const hash = (code: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(code).digest("hex");

// DEMO ONLY: one master code that logs any member in, so no one has to read the server logs.
// Dead unless DEMO_SHOW_OTP=true AND the SMS provider is still "mock"; a real SMS panel disables it.
const MASTER_CODE = "00000";
export const masterCodeEnabled = () => process.env.DEMO_SHOW_OTP === "true" && (process.env.SMS_PROVIDER ?? "mock") === "mock";

export type RequestResult = { ok: true; demoCode?: string } | { ok: false; error: string; retryIn?: number };

/** Sends a code to an existing, active user. Unknown numbers get the same answer, to avoid leaking who is a member. */
export async function requestOtp(mobile: string, now = new Date()): Promise<RequestResult> {
  const user = await db.user.findUnique({ where: { mobile }, select: { id: true, active: true } });
  if (!user || !user.active) {
    logEvent("auth.otp", { mobile: maskMobile(mobile), result: user ? "inactive" : "unknown_number" });
    return { ok: true };
  }

  const recent = await db.otpCode.findMany({
    where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 3_600_000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= MAX_CODES_PER_HOUR) {
    logEvent("auth.otp", { mobile: maskMobile(mobile), result: "hourly_limit" });
    return { ok: false, error: "تعداد درخواست کد زیاد است. یک ساعت دیگر دوباره امتحان کنید." };
  }
  const wait = recent[0] ? OTP_RESEND_SECONDS - Math.floor((now.getTime() - recent[0].createdAt.getTime()) / 1000) : 0;
  if (wait > 0) {
    logEvent("auth.otp", { mobile: maskMobile(mobile), result: "resend_wait", wait });
    return { ok: false, error: `برای ارسال دوباره ${wait.toLocaleString("fa-IR")} ثانیه صبر کنید.`, retryIn: wait };
  }

  const code = String(randomInt(0, 100_000)).padStart(5, "0");
  await db.$transaction([
    db.otpCode.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }), // old codes die
    db.otpCode.create({ data: { userId: user.id, codeHash: hash(code), expiresAt: new Date(now.getTime() + OTP_TTL_SECONDS * 1000) } }),
  ]);
  await sendSms({ kind: "OTP", to: mobile, body: `کد ورود اکسپند: ${code}` });
  logEvent("auth.otp", { mobile: maskMobile(mobile), result: "sent", userId: user.id });
  // Demo servers without an SMS panel: show the code on screen. Never with a real SMS provider.
  const demo = process.env.DEMO_SHOW_OTP === "true" && (process.env.SMS_PROVIDER ?? "mock") === "mock";
  return demo ? { ok: true, demoCode: code } : { ok: true };
}

/** Returns the user id when the code is right; counts wrong tries and burns the code after MAX_ATTEMPTS. */
export async function verifyOtp(mobile: string, code: string, now = new Date()): Promise<string | null> {
  const user = await db.user.findUnique({ where: { mobile }, select: { id: true, active: true } });
  if (!user || !user.active) return null;
  if (masterCodeEnabled() && code === MASTER_CODE) {
    logEvent("auth.login", { mobile: maskMobile(mobile), result: "master_code", userId: user.id });
    return user.id;
  }
  const otp = await db.otpCode.findFirst({
    where: { userId: user.id, usedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) {
    logEvent("auth.login", { mobile: maskMobile(mobile), result: "no_valid_code" });
    return null;
  }
  if (otp.codeHash !== hash(code)) {
    const attempts = otp.attempts + 1;
    logEvent("auth.login", { mobile: maskMobile(mobile), result: "wrong_code", attempts });
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts, usedAt: attempts >= MAX_ATTEMPTS ? now : null } });
    return null;
  }
  // Conditional update so the same code cannot be used twice in parallel.
  const used = await db.otpCode.updateMany({ where: { id: otp.id, usedAt: null }, data: { usedAt: now } });
  logEvent("auth.login", { mobile: maskMobile(mobile), result: used.count === 1 ? "ok" : "code_reused", userId: user.id });
  return used.count === 1 ? user.id : null;
}
