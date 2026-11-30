// Saturday-first Jalali weeks for the booking calendar.
import { jalaliMonthNames, parseJalali, toJalaliInput } from "@/lib/jalali";

const DAY = 86_400_000;
const names = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

/** The 7 days of the week containing `key` ("1405/09/10"), or this week. */
export function weekOf(key?: string) {
  const today = parseJalali(toJalaliInput(new Date()))!;
  const ref = (key && parseJalali(key)) || today;
  const sat = new Date(ref.getTime() - ((ref.getUTCDay() + 1) % 7) * DAY); // UTC midnight of the Tehran Saturday
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sat.getTime() + i * DAY);
    const k = toJalaliInput(new Date(d.getTime() + 12 * 3_600_000)); // noon avoids any boundary issue
    const [, m, dd] = k.split("/").map(Number);
    return { key: k, title: names[i], sub: `${dd.toLocaleString("fa-IR")} ${jalaliMonthNames[m - 1]}`, utcMidnight: d.getTime() };
  });
  const OFFSET = 3.5 * 3_600_000;
  return {
    days,
    from: new Date(sat.getTime() - OFFSET),
    to: new Date(sat.getTime() + 7 * DAY - OFFSET),
    prev: toJalaliInput(new Date(sat.getTime() - 7 * DAY + 12 * 3_600_000)),
    next: toJalaliInput(new Date(sat.getTime() + 7 * DAY + 12 * 3_600_000)),
    isThisWeek: today >= sat && today.getTime() < sat.getTime() + 7 * DAY,
  };
}

/** Current time in ms (kept out of components so render stays pure for the linter). */
export const nowMs = () => Date.now();
