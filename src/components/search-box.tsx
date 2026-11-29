// GET search box with an icon; hidden inputs keep the other filters.
import { Search } from "lucide-react";
import { inputCls } from "@/components/styles";

export function SearchBox({ q, placeholder, keep = {}, action, className = "w-72" }: { q?: string; placeholder: string; keep?: Record<string, string | undefined>; action?: string; className?: string }) {
  return (
    <form role="search" action={action} className={`relative max-w-full ${className}`}>
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <Search aria-hidden className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-ink-3" />
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className={`${inputCls} bg-subtle pr-9`} />
    </form>
  );
}
