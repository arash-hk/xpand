"use client";
// Week grid for one meeting room: click a free half-hour to start, click a later one the same day to
// extend. Busy, past and out-of-hours slots cannot be picked. The pick goes to the form as hidden
// inputs (day, from, to); the server re-checks everything.
import { startTransition, useActionState, useMemo, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Clock, LoaderCircle } from "lucide-react";
import type { FormState } from "@/lib/forms";
import { buttonCls, inputCls } from "@/components/styles";
import { useHydrated } from "@/components/use-hydrated";

const OFFSET = 3.5 * 3_600_000;
const SLOT = 30;
const fa = (n: number) => n.toLocaleString("fa-IR", { useGrouping: false });
const label = (min: number) => `${fa(Math.floor(min / 60))}:${String(min % 60).padStart(2, "0").replace(/\d/g, (d) => fa(Number(d)))}`;
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export type CalendarDay = { key: string; title: string; sub: string; utcMidnight: number };
export type Busy = { start: number; end: number; mine?: boolean; text?: string };

export function BookingCalendar({
  spaceId,
  days,
  openHour,
  closeHour,
  busy,
  hourlyToman,
  now,
  action,
  submitLabel,
  children,
}: {
  spaceId: string;
  days: CalendarDay[];
  openHour: number;
  closeHour: number;
  busy: Busy[];
  hourlyToman: number;
  now: number;
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  /** Extra fields (title, guest name…) rendered under the summary. */
  children?: ReactNode;
}) {
  const [rawPick, setPick] = useState<{ day: number; from: number; to: number } | null>(null);
  const [state, formAction, pending] = useActionState(action, undefined);
  const hydrated = useHydrated();
  const slots = useMemo(() => {
    const out: number[] = [];
    for (let m = openHour * 60; m < closeHour * 60; m += SLOT) out.push(m);
    return out;
  }, [openHour, closeHour]);

  const at = (day: number, min: number) => days[day].utcMidnight + min * 60_000 - OFFSET;
  const busyAt = (day: number, min: number) => {
    const t = at(day, min);
    return busy.find((b) => b.start <= t && t < b.end);
  };
  const isPast = (day: number, min: number) => at(day, min) < now;
  const free = (day: number, min: number) => !busyAt(day, min) && !isPast(day, min);
  // A pick that has since been booked (e.g. by this very request) is dropped.
  const pick = rawPick && Array.from({ length: (rawPick.to - rawPick.from) / SLOT }, (_, i) => rawPick.from + i * SLOT).every((m) => free(rawPick.day, m)) ? rawPick : null;

  const click = (day: number, min: number) => {
    if (!free(day, min)) return;
    if (pick && pick.day === day && min >= pick.from && min < pick.to && pick.to - pick.from === SLOT) return setPick(null);
    if (pick && pick.day === day && min >= pick.from) {
      for (let m = pick.from; m <= min; m += SLOT) if (!free(day, m)) return setPick({ day, from: min, to: min + SLOT });
      return setPick({ ...pick, to: min + SLOT });
    }
    setPick({ day, from: min, to: min + SLOT });
  };
  const selected = (day: number, min: number) => pick && pick.day === day && min >= pick.from && min < pick.to;
  const hours = pick ? (pick.to - pick.from) / 60 : 0;

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        // keep the grid as it is after a validation error
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="grid gap-5 xl:grid-cols-[1fr_300px]"
    >
      <input type="hidden" name="spaceId" value={spaceId} />
      {pick && (
        <>
          <input type="hidden" name="day" value={days[pick.day].key} />
          <input type="hidden" name="from" value={hm(pick.from)} />
          <input type="hidden" name="to" value={hm(pick.to)} />
        </>
      )}

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
          <div className="sticky top-0 border-b border-line bg-subtle" />
          {days.map((d, i) => (
            <div key={d.key} className={`border-b border-r border-line bg-subtle px-2 py-2 text-center ${i === days.length - 1 ? "text-danger/80" : ""}`}>
              <div className="text-xs font-bold text-ink">{d.title}</div>
              <div className="text-[11px] text-ink-3">{d.sub}</div>
            </div>
          ))}
          {slots.map((min) => (
            <div key={min} className="contents">
              <div className="border-b border-line px-2 py-1 text-left text-[10px] text-ink-3 tabular">{min % 60 === 0 ? label(min) : ""}</div>
              {days.map((d, day) => {
                const b = busyAt(day, min);
                const past = isPast(day, min);
                const sel = selected(day, min);
                const startOfBusy = b && at(day, min) === b.start;
                return (
                  <button
                    key={d.key + min}
                    type="button"
                    disabled={!!b || past}
                    onClick={() => click(day, min)}
                    title={b ? (b.mine ? "رزرو شما" : (b.text ?? "رزرو شده")) : undefined}
                    className={`h-7 border-r border-b border-line text-[10px] transition ${
                      sel
                        ? "bg-copper text-white"
                        : b
                          ? b.mine
                            ? "bg-brand-100 text-brand-700"
                            : "bg-brand-600/85 text-white"
                          : past
                            ? "bg-[repeating-linear-gradient(135deg,transparent,transparent_4px,var(--color-canvas)_4px,var(--color-canvas)_8px)]"
                            : "hover:bg-copper-soft"
                    } ${min % 60 === 0 ? "border-t-line-strong" : ""}`}
                  >
                    {startOfBusy ? <span className="block truncate px-1">{b.mine ? "رزرو شما" : (b.text ?? "رزرو شده")}</span> : sel && min === pick!.from ? hm(pick!.from).replace(/\d/g, (x) => fa(Number(x))) : ""}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-card border border-line bg-surface p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
            <Clock className="size-4 text-brand-600" /> زمان انتخابی
          </div>
          {pick ? (
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-3">روز</dt>
                <dd className="font-semibold">{days[pick.day].title} {days[pick.day].sub}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-3">ساعت</dt>
                <dd className="font-semibold tabular">
                  {label(pick.from)} تا {label(pick.to)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-3">مدت</dt>
                <dd className="tabular">{hours.toLocaleString("fa-IR")} ساعت</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-1.5">
                <dt className="text-ink-3">هزینه</dt>
                <dd className="font-bold tabular">{Math.round(hourlyToman * hours).toLocaleString("fa-IR")} تومان</dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs leading-6 text-ink-3">روی یک خانه‌ی خالی بزنید تا شروع شود؛ روی خانه‌ای پایین‌تر در همان روز بزنید تا تا آنجا ادامه پیدا کند.</p>
          )}
        </div>

        {children && <div className="space-y-3 rounded-card border border-line bg-surface p-4">{children}</div>}

        {state?.error && (
          <p role="alert" className="flex items-center gap-2 rounded-control bg-danger-bg px-3 py-2.5 text-sm text-danger">
            <CircleAlert className="size-4 shrink-0" /> {state.error}
          </p>
        )}
        {state?.ok && !pending && (
          <p role="status" className="flex items-center gap-2 rounded-control bg-success-bg px-3 py-2.5 text-sm text-success">
            <CircleCheck className="size-4 shrink-0" /> {state.ok}
          </p>
        )}
        <button className={`${buttonCls("primary")} w-full`} disabled={!pick || pending || !hydrated}>
          {pending && <LoaderCircle className="animate-spin" />}
          {submitLabel}
        </button>
        <div className="flex flex-wrap gap-3 text-[11px] text-ink-3">
          <Legend cls="bg-surface border border-line" text="خالی" />
          <Legend cls="bg-brand-600/85" text="رزرو شده" />
          <Legend cls="bg-brand-100" text="رزرو شما" />
          <Legend cls="bg-copper" text="انتخاب شما" />
        </div>
      </aside>
    </form>
  );
}

function Legend({ cls, text }: { cls: string; text: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`size-3 rounded ${cls}`} /> {text}
    </span>
  );
}

/** Small text input used inside the calendar's side panel. */
export function SideInput(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label: l, ...rest } = props;
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink-2">{l}</span>
      <input {...rest} className={`${inputCls} ${rest.className ?? ""}`} />
    </label>
  );
}
