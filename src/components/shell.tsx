// App chrome for /admin and /panel: side nav + the signed-in user (streamed behind Suspense).
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { logoutAction } from "@/app/login/actions";
import { NavLink } from "@/components/nav-link";

const roleLabel = { SUPER_ADMIN: "سوپر ادمین", BRANCH_ADMIN: "ادمین شعبه", COMPANY_ADMIN: "مدیر برند", MEMBER: "عضو" } as const;

export function Shell({ title, nav, children }: { title: string; nav: { href: string; label: string }[]; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="border-b border-brand-100 bg-white md:w-56 md:shrink-0 md:border-b-0 md:border-l">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href={nav[0].href} className="text-lg font-bold text-brand-700">
            اکسپند
          </Link>
          <span className="text-xs text-brand-400 md:mt-1 md:block">{title}</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-4">
          {/* The active highlight needs the URL, so it streams in; the plain links are in the static shell. */}
          <Suspense
            fallback={nav.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-xl px-3 py-2 text-sm text-brand-600 hover:bg-brand-50">
                {n.label}
              </Link>
            ))}
          >
            {nav.map((n) => (
              <NavLink key={n.href} href={n.href} exact={n.href === nav[0].href}>
                {n.label}
              </NavLink>
            ))}
          </Suspense>
        </nav>
        <div className="border-t border-brand-100 px-4 py-3 md:py-4">
          <Suspense fallback={<div className="h-10" />}>
            <UserBox />
          </Suspense>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}

async function UserBox() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="text-sm">
      <div className="font-medium text-brand-700">{fullName(user)}</div>
      <div className="text-xs text-brand-400">{roleLabel[user.role]}</div>
      <form action={logoutAction} className="mt-3">
        <button className="text-xs text-brand-500 underline hover:text-brand-700">خروج</button>
      </form>
    </div>
  );
}
