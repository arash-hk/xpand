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
import { BranchSwitcher } from "@/components/branch-switcher";
import { Avatar } from "@/components/ui";
import { Skeleton } from "@/components/skeleton";

export type NavItem = { href: string; label: string; icon: ReactNode; section?: string; bottom?: boolean; superOnly?: boolean };

const roleLabel = { SUPER_ADMIN: "سوپر ادمین", BRANCH_ADMIN: "ادمین شعبه", COMPANY_ADMIN: "مدیر برند", MEMBER: "عضو" } as const;

export function Shell({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  const top = nav.filter((n) => !n.bottom && !n.superOnly);
  const superItems = nav.filter((n) => n.superOnly);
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

  const brand = (
        <Link href={nav[0].href} className="flex items-center gap-3 rounded-[14px] bg-side-2 p-2.5 pe-3">
          <Logo />
          <span className="min-w-0">
            <b className="block text-base leading-6 font-extrabold text-white">اکسپند</b>
            <span className="block text-xs text-side-muted">{title}</span>
          </span>
        </Link>
  );

  const sidebar = (
    <div className="flex h-full flex-col px-4 pt-5 pb-4">
      <Suspense fallback={brand}>
        <BrandBlock fallback={brand} />
      </Suspense>

      <nav className="no-scrollbar mt-2 flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="منوی اصلی">
        {sections.map((s) => (
          <div key={s} className="flex flex-col gap-1">
            {s && <span className="px-3 pt-5 pb-1.5 text-[11px] font-semibold text-side-muted">{s}</span>}
            {links(top.filter((n) => (n.section ?? "") === s))}
          </div>
        ))}
        {superItems.length > 0 && (
          <Suspense fallback={null}>
            <SuperOnly>
              <div className="flex flex-col gap-1">
                <span className="px-3 pt-5 pb-1.5 text-[11px] font-semibold text-side-muted">مدیریت کل</span>
                {links(superItems)}
              </div>
            </SuperOnly>
          </Suspense>
        )}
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

/** Super admin gets the branch switcher; everyone else sees their own branch name. */
async function BrandBlock({ fallback }: { fallback: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) return fallback;
  if (user.role === "SUPER_ADMIN") {
    const branches = await db.branch.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } });
    return <BranchSwitcher branches={branches} current={user.viewBranchId} />;
  }
  const branch = user.branchId ? await db.branch.findUnique({ where: { id: user.branchId }, select: { name: true } }) : null;
  return (
    <div className="flex items-center gap-3 rounded-[14px] bg-side-2 p-2.5 pe-3">
      <Logo />
      <span className="min-w-0">
        <b className="block text-base leading-6 font-extrabold text-white">اکسپند</b>
        <span className="block truncate text-xs text-side-muted">{branch?.name ?? "اکسپند"}</span>
      </span>
    </div>
  );
}

async function SuperOnly({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return user?.role === "SUPER_ADMIN" ? children : null;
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
