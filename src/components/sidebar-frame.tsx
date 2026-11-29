"use client";
// Desktop: fixed dark sidebar. Below lg: a top bar with a menu button that opens the sidebar as a drawer.
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

export function SidebarFrame({ sidebar, children, title }: { sidebar: ReactNode; children: ReactNode; title: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-side-line bg-side px-4 lg:hidden">
        <span className="flex items-center gap-2 text-white">
          <Logo />
          <b className="text-sm">اکسپند</b>
          <span className="text-xs text-side-muted">{title}</span>
        </span>
        <button type="button" onClick={() => setOpen(true)} aria-label="باز کردن منو" aria-expanded={open} className="rounded-lg p-2 text-side-text hover:bg-side-2">
          <Menu className="size-5" />
        </button>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-side/60 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        // Any link click inside the drawer closes it.
        onClickCapture={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
        className={`fixed inset-y-0 right-0 z-50 flex w-[264px] flex-col bg-side transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:w-[248px] lg:translate-x-0 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <button type="button" onClick={() => setOpen(false)} aria-label="بستن منو" className="absolute top-5 left-3 rounded-lg p-1.5 text-side-muted hover:bg-side-2 lg:hidden">
          <X className="size-4" />
        </button>
        {sidebar}
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-9 lg:py-7">{children}</main>
    </div>
  );
}

export function Logo() {
  return (
    <span aria-hidden className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-[11px] bg-[linear-gradient(135deg,#d98c5c,#563a35)] font-sans text-lg font-black text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]">
      X
    </span>
  );
}
