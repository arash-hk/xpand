// Small FormData readers for Server Actions. Inputs accept Persian or Latin digits.
import { parseJalali, toLatinDigits } from "@/lib/jalali";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: string } | undefined;

export class FieldError extends Error {
  constructor(public field: string, message: string) {
    super(message);
  }
}

export function text(fd: FormData, name: string, opts: { required?: string; max?: number } = {}): string | null {
  const v = String(fd.get(name) ?? "").trim();
  if (!v) {
    if (opts.required) throw new FieldError(name, opts.required);
    return null;
  }
  if (v.length > (opts.max ?? 200)) throw new FieldError(name, "متن خیلی طولانی است");
  return v;
}

export function mobile(fd: FormData, name = "mobile"): string {
  const v = toLatinDigits(String(fd.get(name) ?? "")).replace(/[\s-]/g, "").replace(/^\+98/, "0").replace(/^98(?=9)/, "0");
  if (!/^09\d{9}$/.test(v)) throw new FieldError(name, "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود");
  return v;
}

export function digits(fd: FormData, name: string, opts: { length?: number; label: string }): string | null {
  const v = toLatinDigits(String(fd.get(name) ?? "")).replace(/\s/g, "");
  if (!v) return null;
  if (!/^\d+$/.test(v) || (opts.length && v.length !== opts.length)) throw new FieldError(name, `${opts.label} باید ${opts.length?.toLocaleString("fa-IR")} رقم باشد`);
  return v;
}

export function int(fd: FormData, name: string, opts: { min?: number; max?: number; fallback?: number } = {}): number {
  const raw = toLatinDigits(String(fd.get(name) ?? "")).trim();
  if (!raw && opts.fallback != null) return opts.fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || (opts.min != null && n < opts.min) || (opts.max != null && n > opts.max)) {
    throw new FieldError(name, "عدد معتبر وارد کنید");
  }
  return n;
}

/** Toman typed by the admin (with or without separators) → rial BigInt. */
export function tomanToRial(fd: FormData, name: string, opts: { required?: boolean } = {}): bigint {
  const raw = toLatinDigits(String(fd.get(name) ?? "")).replace(/[,٬،\s]/g, "");
  if (!raw) {
    if (opts.required) throw new FieldError(name, "مبلغ را وارد کنید");
    return 0n;
  }
  if (!/^\d{1,15}$/.test(raw)) throw new FieldError(name, "مبلغ را فقط با عدد (تومان) وارد کنید");
  return BigInt(raw) * 10n;
}

export function jalaliDate(fd: FormData, name: string, opts: { required?: boolean } = {}): Date | null {
  const raw = String(fd.get(name) ?? "").trim();
  if (!raw) {
    if (opts.required) throw new FieldError(name, "تاریخ را وارد کنید");
    return null;
  }
  const d = parseJalali(raw);
  if (!d) throw new FieldError(name, "تاریخ را به شکل ۱۴۰۵/۰۹/۰۸ وارد کنید");
  return d;
}

export const checkbox = (fd: FormData, name: string) => fd.get(name) === "on";

/** Turns a thrown FieldError into form state; rethrows anything else (including redirect). */
export function toFormState(e: unknown): FormState {
  if (e instanceof FieldError) return { fieldErrors: { [e.field]: e.message } };
  throw e;
}

/** Unique-constraint violation from Prisma (P2002). */
export const isUniqueError = (e: unknown) => typeof e === "object" && e != null && (e as { code?: string }).code === "P2002";
