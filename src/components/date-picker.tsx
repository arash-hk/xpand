"use client";
// Jalali date field: type "1405/09/08" or pick from a calendar. Submits the typed text; the server parses it.
import { useId, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { jalaliMonthLength, jalaliToDate, parseJalali, toJalaliInput, toLatinDigits } from "@/lib/jalali";
import { inputCls } from "@/components/styles";

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const weekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"]; // Saturday first
const fa = (n: number) => n.toLocaleString("fa-IR", { useGrouping: false });
const pad = (n: number) => String(n).padStart(2, "0");
const split = (s: string) => s.split("/").map(Number) as [number, number, number];

export function JalaliDatePicker({ name, defaultValue, placeholder = "1405/09/08", id }: { name: string; defaultValue?: string; placeholder?: string; id?: string }) {
  const [text, setText] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const today = toJalaliInput(new Date());
  const valid = parseJalali(text) ? toLatinDigits(text) : null;
  const [view, setView] = useState<[number, number]>(() => {
    const [y, m] = split(valid ?? today);
    return [y, m];
  });
  const popId = useId();

  const [vy, vm] = view;
  const firstWeekday = (jalaliToDate(vy, vm, 1).getUTCDay() + 1) % 7; // 0 = Saturday
  const days = jalaliMonthLength(vy, vm);
  const shift = (d: number) => {
    const idx = vy * 12 + (vm - 1) + d;
    setView([Math.floor(idx / 12), (idx % 12) + 1]);
  };
  const pick = (d: number) => {
    setText(`${vy}/${pad(vm)}/${pad(d)}`);
    setOpen(false);
  };
  const toggle = () => {
    if (!open && valid) {
      const [y, m] = split(valid);
      setView([y, m]);
    }
    setOpen(!open);
  };
  const selected = valid ? split(valid) : null;
  const [ty, tm, td] = split(today);

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <input
        id={id ?? name}
        name={name}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        className={`${inputCls} pl-10 text-left tabular`}
      />
      <button type="button" onClick={toggle} aria-label="باز کردن تقویم" aria-expanded={open} aria-controls={popId} className="absolute inset-y-0 left-1.5 my-auto flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-canvas hover:text-brand-600">
        <CalendarDays className="size-4" />
      </button>

      {open && (
        <div id={popId} role="dialog" aria-label="انتخاب تاریخ" tabIndex={-1} className="absolute top-full left-0 z-30 mt-1.5 w-72 rounded-card border border-line bg-surface p-3 shadow-[0_12px_32px_-8px_rgb(51_33_26/0.18)]">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} aria-label="ماه قبل" className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas">
              <ChevronRight className="size-4" />
            </button>
            <span className="text-sm font-bold text-ink">
              {months[vm - 1]} {fa(vy)}
            </span>
            <button type="button" onClick={() => shift(1)} aria-label="ماه بعد" className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas">
              <ChevronLeft className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-ink-3">
            {weekdays.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = i + 1;
              const isSel = selected && selected[0] === vy && selected[1] === vm && selected[2] === d;
              const isToday = ty === vy && tm === vm && td === d;
              const friday = (firstWeekday + i) % 7 === 6;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => pick(d)}
                  aria-pressed={!!isSel}
                  className={`flex h-9 items-center justify-center rounded-[9px] text-[13px] tabular transition ${
                    isSel ? "bg-brand-600 font-bold text-white" : isToday ? "font-bold text-copper ring-1 ring-copper/40 ring-inset" : friday ? "text-danger/70 hover:bg-canvas" : "text-ink hover:bg-canvas"
                  }`}
                >
                  {fa(d)}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-xs">
            <button type="button" onClick={() => {
                setText(today);
                setView([ty, tm]);
                setOpen(false);
              }} className="rounded-md px-2 py-1 font-semibold text-brand-600 hover:bg-brand-50">
              امروز
            </button>
            {text && (
              <button type="button" onClick={() => {
                  setText("");
                  setOpen(false);
                }} className="rounded-md px-2 py-1 text-ink-3 hover:bg-canvas hover:text-ink">
                پاک کردن
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
