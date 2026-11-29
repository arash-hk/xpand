// Display helpers. Money is stored in rial (BigInt); the UI shows toman by default.

const faDigits = new Intl.NumberFormat("fa-IR");

export function rialToToman(rial: bigint): bigint {
  return rial / 10n;
}

/** "۱۶۵٬۰۰۰٬۰۰۰ ریال" or "۱۶٬۵۰۰٬۰۰۰ تومان" */
export function formatMoney(rial: bigint, unit: "toman" | "rial" = "toman"): string {
  const value = unit === "toman" ? rialToToman(rial) : rial;
  return `${faDigits.format(value)} ${unit === "toman" ? "تومان" : "ریال"}`;
}

/** English invoice side: "165,000,000" */
export function formatMoneyEn(rial: bigint): string {
  return new Intl.NumberFormat("en-US").format(rial);
}

export function formatUsd(amount: number | string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(amount));
}

const jalaliFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const jalaliLong = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const gregFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }); // 2026-11-29

export const formatJalali = (d: Date) => jalaliFmt.format(d);
export const formatJalaliLong = (d: Date) => jalaliLong.format(d);
export const formatGregorian = (d: Date) => gregFmt.format(d).replaceAll("-", "/");

/** Jalali year as a Latin-digit number, used in invoice numbers */
export function jalaliYear(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    timeZone: "Asia/Tehran",
    year: "numeric",
  }).formatToParts(d);
  return Number(parts.find((p) => p.type === "year")!.value);
}

export const fullName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName}`;

/** "۱۸۴ میلیون" / "۲٫۵ میلیارد" — rounded toman for cards and badges. */
export function formatTomanShort(rial: bigint): string {
  const toman = Number(rial / 10n);
  const fmt = (n: number) => n.toLocaleString("fa-IR", { maximumFractionDigits: 1 });
  if (toman >= 1e9) return `${fmt(toman / 1e9)} میلیارد`;
  if (toman >= 1e6) return `${fmt(toman / 1e6)} میلیون`;
  if (toman >= 1e3) return `${fmt(toman / 1e3)} هزار`;
  return fmt(toman);
}

/** "09120000150" → "0912 000 0150" */
export const formatMobile = (m: string) => (m.length === 11 ? `${m.slice(0, 4)} ${m.slice(4, 7)} ${m.slice(7)}` : m);
