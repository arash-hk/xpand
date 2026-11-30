// Jalali ⇄ Gregorian conversion (jalaali-js algorithm) for date inputs typed as ۱۴۰۵/۰۹/۰۸.
// Dates are stored as UTC midnight of the Tehran calendar day.

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy: number) {
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  for (let i = 1; i < BREAKS.length; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

export function jalaliMonthLength(jy: number, jm: number) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

export function jalaliToDate(jy: number, jm: number, jd: number): Date {
  const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
  return new Date(Date.UTC(gy, gm - 1, gd));
}

/** "۱۴۰۵/۰۹/۰۸" or "1405-9-8" → Date (UTC midnight), or null if it is not a real Jalali date. */
export function parseJalali(input: string): Date | null {
  const m = toLatinDigits(input).trim().match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (!m) return null;
  const [jy, jm, jd] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > jalaliMonthLength(jy, jm)) return null;
  return jalaliToDate(jy, jm, jd);
}

/** Date → "1405/09/08" in Latin digits (for form default values). */
export function toJalaliInput(d: Date): string {
  const p = new Intl.DateTimeFormat("en-US-u-ca-persian", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return `${get("year").replace(/\D/g, "")}/${get("month")}/${get("day")}`;
}

export function toLatinDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
}

/** Now + n days (kept out of components so render stays pure for the linter). */
export const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);

/** [jy, jm] of a date in Tehran time. */
export function jalaliMonthOf(d: Date): [number, number] {
  const [y, m] = toJalaliInput(d).split("/").map(Number);
  return [y, m];
}

/** First and last day of a Jalali month (UTC midnight of each Tehran calendar day). */
export function jalaliMonthRange(jy: number, jm: number): { start: Date; end: Date } {
  return { start: jalaliToDate(jy, jm, 1), end: jalaliToDate(jy, jm, jalaliMonthLength(jy, jm)) };
}

export function addJalaliMonths(jy: number, jm: number, n: number): [number, number] {
  const idx = jy * 12 + (jm - 1) + n;
  return [Math.floor(idx / 12), (idx % 12) + 1];
}

export const jalaliMonthNames = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

/** "آذر ۱۴۰۵" */
export const jalaliMonthLabel = (jy: number, jm: number) => `${jalaliMonthNames[jm - 1]} ${jy.toLocaleString("fa-IR", { useGrouping: false })}`;
