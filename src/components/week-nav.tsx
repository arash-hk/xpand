// Room tabs + previous/next week links for booking calendars (server component).
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function WeekNav({ base, rooms, room, week, prev, next, isThisWeek, label }: { base: string; rooms: { id: string; name: string }[]; room: string; week: string; prev: string; next: string; isThisWeek: boolean; label: string }) {
  const href = (r: string, w: string) => `${base}?${new URLSearchParams({ room: r, week: w })}`;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <nav aria-label="اتاق" className="flex gap-0.5 rounded-xl bg-canvas p-1">
        {rooms.map((r) => (
          <Link key={r.id} href={href(r.id, week)} aria-current={r.id === room ? "page" : undefined} className={`rounded-[9px] px-3 py-1.5 text-[13px] ${r.id === room ? "bg-surface font-semibold text-ink shadow-tab" : "font-medium text-ink-2 hover:text-ink"}`}>
            {r.name}
          </Link>
        ))}
      </nav>
      <nav aria-label="هفته" className="ms-auto flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
        <Link href={href(room, prev)} aria-label="هفته‌ی قبل" className="rounded-lg p-1.5 text-ink-2 hover:bg-canvas">
          <ChevronRight className="size-4" />
        </Link>
        <span className="min-w-40 text-center text-sm font-semibold text-ink">{label}</span>
        <Link href={href(room, next)} aria-label="هفته‌ی بعد" className="rounded-lg p-1.5 text-ink-2 hover:bg-canvas">
          <ChevronLeft className="size-4" />
        </Link>
      </nav>
      {!isThisWeek && (
        <Link href={`${base}?${new URLSearchParams({ room })}`} className="text-xs font-medium text-copper hover:underline">
          این هفته
        </Link>
      )}
    </div>
  );
}
