// App chrome for /admin and /panel: dark sidebar (drawer on mobile) + the signed-in user, streamed behind Suspense.
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { logoutAction } from "@/app/login/actions";
import { NavLink } from "@/components/nav-link";
import { navCls, navIconCls } from "@/components/styles";
import { Logo, SidebarFrame } from "@/components/sidebar-frame";
import { Avatar } from "@/components/ui";
import { Skeleton } from "@/components/skeleton";

export type NavItem = { href: string; label: string; icon: ReactNode; section?: string; bottom?: boolean };

const roleLabel = { SUPER_ADMIN: "سوپر ادمین", BRANCH_ADMIN: "ادمین شعبه", COMPANY_ADMIN: "مدیر برند", MEMBER: "عضو" } as const;

export function Shell({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  const top = nav.filter((n) => !n.bottom);
  const bottom = nav.filter((n) => n.bottom);
  const sections = [...new Set(top.map((n) => n.section ?? ""))];

  const links = (items: NavItem[]) => (
    // The active highlight needs the URL, so it streams in; plain links are in the static shell.
    <Suspense
      fallback={items.map((n) => (
        <Link key={n.href} href={n.href} className={navCls(false)}>
          <span className={navIconCls(false)}>{n.icon}</span>
          <span className="flex-1 truncate">{n.label}</span>
        </Link>
      ))}
    >
      {items.map((n) => (
        <NavLink key={n.href} href={n.href} exact={n.href === nav[0].href} icon={n.icon}>
          {n.label}
        </NavLink>
      ))}
    </Suspense>
  );

  const sidebar = (
    <div className="flex h-full flex-col px-4 pt-5 pb-4">
      <Link href={nav[0].href} className="flex items-center gap-3 rounded-[14px] bg-side-2 p-2.5 pe-3">
        <Logo />
        <span className="min-w-0">
          <b className="block text-base leading-6 font-extrabold text-white">اکسپند</b>
          <Suspense fallback={<span className="block text-xs text-side-muted">{title}</span>}>
            <BranchName fallback={title} />
          </Suspense>
        </span>
      </Link>

      <nav className="mt-2 flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="منوی اصلی">
        {sections.map((s) => (
          <div key={s} className="flex flex-col gap-1">
            {s && <span className="px-3 pt-5 pb-1.5 text-[11px] font-semibold text-side-muted">{s}</span>}
            {links(top.filter((n) => (n.section ?? "") === s))}
          </div>
        ))}
        <div className="mt-auto flex flex-col gap-1 pt-4">{links(bottom)}</div>
      </nav>

      <div className="mt-3 border-t border-side-line pt-3">
        <Suspense fallback={<Skeleton className="h-11 w-full opacity-10" />}>
          <UserBox />
        </Suspense>
      </div>
    </div>
  );

  return (
    <SidebarFrame sidebar={sidebar} title={title}>
      {children}
    </SidebarFrame>
  );
}

async function BranchName({ fallback }: { fallback: string }) {
  const user = await getCurrentUser();
  const branch = user?.branchId ? await db.branch.findUnique({ where: { id: user.branchId }, select: { name: true } }) : null;
  return <span className="block truncate text-xs text-side-muted">{branch?.name ?? (user?.role === "SUPER_ADMIN" ? "همه‌ی شعبه‌ها" : fallback)}</span>;
}

async function UserBox() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-2.5 px-1">
      <Avatar name={fullName(user)} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-semibold text-white">{fullName(user)}</div>
        <div className="text-[11px] text-side-muted">{roleLabel[user.role]}</div>
      </div>
      <form action={logoutAction}>
        <button aria-label="خروج" title="خروج" className="rounded-lg p-2 text-side-muted transition hover:bg-side-2 hover:text-white">
          <LogOut className="size-[18px]" />
        </button>
      </form>
    </div>
  );
}
