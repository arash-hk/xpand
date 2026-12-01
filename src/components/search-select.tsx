"use client";
// Searchable select (ARIA combobox). Submits its value through a hidden input, so it works in any form.
import { useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { toLatinDigits } from "@/lib/jalali";
import { inputCls } from "@/components/styles";

export type Option = { value: string; label: string; hint?: string };

/** Persian-friendly matching: ignores Arabic/Persian letter variants, ZWNJ and digit style. */
const norm = (s: string) =>
  toLatinDigits(s)
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[‌\s]+/g, " ")
    .trim();

export function SearchSelect({
  name,
  options,
  defaultValue,
  placeholder = "انتخاب کنید",
  emptyLabel,
  disabled,
  id,
}: {
  name: string;
  options: Option[];
  defaultValue?: string | null;
  placeholder?: string;
  /** When set, the list starts with a "none" option (value ""). */
  emptyLabel?: string;
  disabled?: boolean;
  id?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const all = useMemo(() => (emptyLabel != null ? [{ value: "", label: emptyLabel }, ...options] : options), [options, emptyLabel]);
  const shown = useMemo(() => {
    const q = norm(query);
    if (!q) return all.slice(0, 200);
    return all.filter((o) => o.value !== "" && norm(`${o.label} ${o.hint ?? ""}`).includes(q)).slice(0, 200);
  }, [all, query]);
  const selected = all.find((o) => o.value === value);

  const openList = () => {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    setActive(Math.max(0, all.findIndex((o) => o.value === value)));
  };
  const choose = (o: Option) => {
    setValue(o.value);
    setOpen(false);
    setQuery("");
    inputRef.current?.focus();
  };
  const move = (delta: number) => {
    const next = Math.min(shown.length - 1, Math.max(0, active + delta));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input type="hidden" name={name} value={value} />
      <div className="relative">
        <Search aria-hidden className={`pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-ink-3 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} />
        <input
          ref={inputRef}
          id={id ?? name}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
          disabled={disabled}
          autoComplete="off"
          value={open ? query : (selected?.label ?? "")}
          placeholder={open ? "جستجو…" : placeholder}
          onFocus={openList}
          onClick={() => !open && openList()}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (open) move(1);
              else openList();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Enter" && open) {
              e.preventDefault(); // pick the option instead of submitting the form
              if (shown[active]) choose(shown[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className={`${inputCls} cursor-pointer pe-9 ${open ? "pr-9" : ""} ${!open && !selected?.value ? "text-ink-3" : ""}`}
        />
        {value && !open && emptyLabel != null && !disabled ? (
          <button type="button" aria-label="پاک کردن" onClick={() => setValue("")} className="absolute inset-y-0 left-2 my-auto flex size-6 items-center justify-center rounded-md text-ink-3 hover:bg-canvas hover:text-ink">
            <X className="size-3.5" />
          </button>
        ) : (
          <ChevronDown aria-hidden className={`pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
        )}
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          className="no-scrollbar absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-control border border-line bg-surface p-1 shadow-[0_12px_32px_-8px_rgb(51_33_26/0.18)]"
        >
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">موردی پیدا نشد</li>}
          {shown.map((o, i) => (
            <li
              key={o.value || "__none"}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the input
              onClick={() => choose(o)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2 rounded-[9px] px-3 py-2 text-sm ${i === active ? "bg-canvas" : ""} ${o.value === "" ? "text-ink-3" : "text-ink"}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{o.label}</span>
                {o.hint && <span className="block truncate text-xs text-ink-3">{o.hint}</span>}
              </span>
              {o.value === value && <Check className="size-4 shrink-0 text-brand-600" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
