"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { navCls, navIconCls } from "@/components/styles";

export function NavLink({ href, exact, icon, children }: { href: string; exact?: boolean; icon: ReactNode; children: ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(href + "/");
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={navCls(active)}>
      {active && <span aria-hidden className="absolute inset-y-3 -right-4 w-[3px] rounded-l bg-copper" />}
      <span className={navIconCls(active)}>{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      <Pending />
    </Link>
  );
}

/** Small pulsing dot while the clicked page is loading. */
function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`size-1.5 rounded-full bg-copper transition-opacity ${pending ? "animate-pulse opacity-100" : "opacity-0"}`} />;
}
