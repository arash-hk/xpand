"use client";
// Super admin only: pick which branch the admin pages show ("all branches" or one).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Globe, LoaderCircle } from "lucide-react";
import { setViewBranch } from "@/app/login/actions";
import { Logo } from "@/components/sidebar-frame";

export function BranchSwitcher({ branches, current }: { branches: { id: string; name: string; code: string }[]; current: string | null }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const active = branches.find((b) => b.id === current);

  const choose = (id: string) => {
    setOpen(false);
    start(async () => {
      await setViewBranch(id);
      router.refresh();
    });
  };

  const item = (id: string, label: string, sub: string, icon?: React.ReactNode) => (
    <li key={id || "all"}>
      <button
        type="button"
        role="menuitemradio"
        aria-checked={(current ?? "") === id}
        onClick={() => choose(id)}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-right text-sm text-side-text hover:bg-side-2 hover:text-white"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-side-2 text-[11px] font-bold text-side-text">{icon ?? sub}</span>
        <span className="flex-1 truncate">{label}</span>
        {(current ?? "") === id && <Check className="size-4 text-copper" />}
      </button>
    </li>
  );

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-[14px] bg-side-2 p-2.5 pe-3 text-right transition hover:bg-side-2/80 focus-visible:ring-2 focus-visible:ring-copper focus-visible:outline-none"
      >
        <Logo />
        <span className="min-w-0 flex-1">
          <b className="block text-base leading-6 font-extrabold text-white">اکسپند</b>
          <span className="block truncate text-xs text-side-muted">{active ? active.name : "همه‌ی شعبه‌ها"}</span>
        </span>
        {pending ? <LoaderCircle className="size-4 animate-spin text-copper" /> : <ChevronsUpDown className="size-4 text-side-muted" />}
      </button>
      {open && (
        <ul role="menu" className="absolute inset-x-0 top-full z-50 mt-2 rounded-[14px] border border-side-line bg-side p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.6)]">
          <li className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold text-side-muted">نمایش شعبه</li>
          {item("", "همه‌ی شعبه‌ها", "", <Globe className="size-3.5" />)}
          {branches.map((b) => item(b.id, b.name, b.code))}
        </ul>
      )}
    </div>
  );
}
