import { Suspense } from "react";
import Link from "next/link";
import { CalendarClock, ChevronLeft, LayoutGrid, Plus, UserCheck, Wallet } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, editableRoles, requireAdmin, type CurrentUser } from "@/lib/auth";
import { formatJalali, formatMobile, formatTomanShort, fullName } from "@/lib/format";
import { daysFromNow, toLatinDigits } from "@/lib/jalali";
import { Avatar, Badge, Card, Code, EmptyState, LinkButton, PageHeader, StatCard, Table, Toolbar, fa } from "@/components/ui";
import { StatsSkeleton, TableSkeleton } from "@/components/skeleton";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { LinkTabs } from "@/components/tabs";
import { SearchBox } from "@/components/search-box";

export default function MembersPage(props: PageProps<"/admin/members">) {
  return (
    <>
      <PageHeader
        title="اعضا"
        sub={
          <Suspense fallback="…">
            <Subtitle />
          </Suspense>
        }
        action={
          <LinkButton href="/admin/members/new" icon={<Plus />}>
            عضو جدید
          </LinkButton>
        }
      />
      <Suspense fallback={<StatsSkeleton />}>
        <Stats />
      </Suspense>
      <div className="mt-6">
        <Suspense fallback={<TableSkeleton />}>
          <Members searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}

const memberRoles = (admin: CurrentUser) => ({ ...branchScope(admin), role: { in: editableRoles(admin.role) } });

async function Subtitle() {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  const [members, brands, spaces] = await Promise.all([
    db.user.count({ where: { ...memberRoles(admin), active: true } }),
    db.company.count({ where: scope }),
    db.space.count({ where: { ...scope, active: true, type: { not: "MEETING_ROOM" } } }),
  ]);
  return (
    <>
      {fa(members)} عضو فعال در {fa(brands)} برند و {fa(spaces)} فضا
    </>
  );
}

async function Stats() {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [active, newThisMonth, spaces, ending, overdue] = await Promise.all([
    db.user.count({ where: { ...memberRoles(admin), active: true } }),
    db.user.count({ where: { ...memberRoles(admin), createdAt: { gte: monthStart } } }),
    db.space.findMany({
      where: { ...scope, active: true, type: { in: ["HOT_DESK", "DEDICATED_DESK", "PRIVATE_OFFICE"] } },
      select: { capacity: true, contracts: { where: { status: "ACTIVE" }, select: { seats: true } } },
    }),
    db.contract.count({ where: { ...scope, status: "ACTIVE", endDate: { lte: daysFromNow(30) } } }),
    db.invoice.findMany({ where: { ...scope, status: "OVERDUE" }, select: { total: true, paidAmount: true, userId: true } }),
  ]);
  const capacity = spaces.reduce((s, x) => s + x.capacity, 0);
  const used = spaces.reduce((s, x) => s + Math.min(x.capacity, x.contracts.reduce((a, c) => a + c.seats, 0)), 0);
  const debt = overdue.reduce((s, i) => s + (i.total - i.paidAmount), 0n);
  const debtors = new Set(overdue.map((i) => i.userId)).size;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="اعضای فعال" value={fa(active)} unit="نفر" note={newThisMonth && newThisMonth < active ? `+${fa(newThisMonth)} این ماه` : undefined} noteTone="green" icon={<UserCheck />} />
      <StatCard label="اشغال صندلی‌ها" value={`${fa(capacity ? Math.round((used / capacity) * 100) : 0)}٪`} note={`${fa(capacity - used)} صندلی خالی`} icon={<LayoutGrid />} href="/admin/occupancy" />
      <StatCard label="قرارداد رو به پایان" value={fa(ending)} unit="قرارداد" note="۳۰ روز آینده" noteTone="amber" icon={<CalendarClock />} iconTone="copper" href="/admin/contracts?filter=ending" />
      <StatCard label="مطالبات معوق" value={formatTomanShort(debt)} unit="تومان" note={`${fa(debtors)} عضو بدهکار`} noteTone="red" icon={<Wallet />} iconTone="red" href="/admin/members?status=debtor" />
    </div>
  );
}

const statusTabs = ["all", "active", "inactive", "debtor", "pending"] as const;
type Status = (typeof statusTabs)[number];

async function Members({ searchParams }: { searchParams: PageProps<"/admin/members">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q)?.trim();
  const s = one(sp.status) as Status | undefined;
  const status: Status = s && statusTabs.includes(s) ? s : "active";
  const page = pageFrom(sp.page);
  const now = new Date();

  const base: Prisma.UserWhereInput = memberRoles(admin);
  if (q) {
    const needle = toLatinDigits(q);
    base.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { mobile: { contains: needle } },
      { company: { brandName: { contains: q, mode: "insensitive" } } },
    ];
  }
  const filters: Record<Status, Prisma.UserWhereInput> = {
    all: {},
    active: { active: true },
    inactive: { active: false },
    debtor: { invoices: { some: { status: "OVERDUE" } } },
    pending: { approvalPending: true },
  };
  const where = { ...base, ...filters[status] };

  const [counts, total, members] = await Promise.all([
    Promise.all(statusTabs.map((t) => db.user.count({ where: { ...base, ...filters[t] } }))),
    db.user.count({ where }),
    db.user.findMany({
      where,
      include: {
        company: {
          select: { id: true, brandName: true, managerId: true, contracts: { where: { status: "ACTIVE" }, include: { space: { select: { code: true } } }, orderBy: { startDate: "asc" } } },
        },
        contracts: { where: { status: "ACTIVE" }, include: { space: { select: { code: true } } }, orderBy: { startDate: "asc" } },
        invoices: { where: { status: "OVERDUE" }, select: { total: true, paidAmount: true } },
        payments: { where: { status: "PENDING" }, select: { id: true } },
        branch: { select: { code: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const labels: Record<Status, string> = { all: "همه", active: "فعال", inactive: "غیرفعال", debtor: "بدهکار", pending: "درخواست مدیر برند" };
  const allBranches = admin.role === "SUPER_ADMIN" && !admin.viewBranchId; // show which branch each member is in

  return (
    <Card flush>
      <Toolbar>
        <LinkTabs base="/admin/members" param="status" active={status} keep={{ q }} items={statusTabs.map((t, i) => ({ value: t, label: labels[t], count: counts[i] }))} />
        <div className="ms-auto">
          <SearchBox q={q} keep={{ status }} placeholder="جستجو در نام، موبایل یا برند" />
        </div>
      </Toolbar>
      {q && (
        <div className="-mt-1 flex items-center gap-2 px-4 pb-3 text-xs">
          <Badge tone="brand" dot={false}>
            جستجو: {q}
          </Badge>
          <Link href={`/admin/members?status=${status}`} className="font-medium text-copper hover:underline">
            پاک کردن
          </Link>
        </div>
      )}
      {members.length === 0 ? (
        <EmptyState text={q ? "عضوی با این مشخصات پیدا نشد." : "هنوز عضوی در این دسته نیست."} action={<LinkButton href="/admin/members/new" variant="secondary" size="sm" icon={<Plus />}>عضو جدید</LinkButton>} />
      ) : (
        <Table head={["عضو", "برند", "فضا", "پایان قرارداد", "وضعیت مالی", ""]} minWidth={920}>
          {members.map((m) => {
            // Brand members sit in their brand's office: fall back to the company's contracts.
            const contracts = m.contracts.length ? m.contracts : (m.company?.contracts ?? []);
            const contract = contracts[0];
            const debt = m.invoices.reduce((s, i) => s + (i.total - i.paidAmount), 0n);
            const isManager = m.company?.managerId === m.id;
            return (
              <tr key={m.id} className={m.active ? "" : "opacity-60"}>
                <td>
                  <Link href={`/admin/members/${m.id}`} className="flex items-center gap-3">
                    <Avatar name={fullName(m)} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="font-semibold text-ink hover:text-brand-600">{fullName(m)}</span>
                        {isManager && <Badge tone="brand">مدیر برند</Badge>}
                        {m.role === "BRANCH_ADMIN" && <Badge tone="copper">ادمین</Badge>}
                        {m.approvalPending ? <Badge tone="amber">در انتظار تأیید</Badge> : !m.active && <Badge>غیرفعال</Badge>}
                        {allBranches && m.branch && <Code>{m.branch.code}</Code>}
                      </span>
                      <span dir="ltr" className="block text-right font-mono text-xs tracking-wide text-ink-3">
                        {formatMobile(m.mobile)}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="text-ink-2">{m.company ? <Link href={`/admin/companies/${m.company.id}`} className="hover:text-brand-600">{m.company.brandName}</Link> : <span className="text-ink-3">—</span>}</td>
                <td>
                  <div className="flex flex-wrap gap-1">{contracts.length ? contracts.map((c) => <Code key={c.id}>{c.space.code}</Code>) : <span className="text-ink-3">—</span>}</div>
                </td>
                <td>{contract ? <ContractEnd start={contract.startDate} end={contract.endDate} now={now} /> : <span className="text-ink-3">—</span>}</td>
                <td>
                  {debt > 0n ? (
                    <Badge tone="red">بدهکار · {formatTomanShort(debt)}</Badge>
                  ) : m.payments.length ? (
                    <Badge tone="amber">رسید در انتظار تأیید</Badge>
                  ) : (
                    <Badge tone="green">تسویه</Badge>
                  )}
                </td>
                <td className="w-12">
                  <Link href={`/admin/members/${m.id}`} aria-label={`جزئیات ${fullName(m)}`} className="inline-flex size-8 items-center justify-center rounded-[9px] text-ink-3 hover:bg-canvas hover:text-ink">
                    <ChevronLeft className="size-4" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pager page={page} total={total} base="/admin/members" params={{ q, status }} label="عضو" />
    </Card>
  );
}

/** End date, time left and a thin bar showing how much of the contract has passed. */
function ContractEnd({ start, end, now }: { start: Date; end: Date | null; now: Date }) {
  if (!end) {
    return (
      <span className="text-[13px] font-medium text-ink">
        نامحدود <span className="text-[11px] font-normal text-ink-3">قرارداد باز</span>
      </span>
    );
  }
  const days = Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
  const soon = days <= 30;
  const passed = Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / (end.getTime() - start.getTime())));
  const left = days < 0 ? "گذشته" : days < 31 ? `${fa(days)} روز مانده` : `${fa(Math.round(days / 30))} ماه مانده`;
  return (
    <div className="w-32">
      <div className="flex items-baseline gap-1.5">
        <span className="tabular text-[13px] font-medium text-ink">{formatJalali(end)}</span>
        <span className={`text-[11px] ${soon ? "font-semibold text-copper" : "text-ink-3"}`}>{left}</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${soon ? "bg-copper" : "bg-brand-600"}`} style={{ width: `${Math.round(passed * 100)}%` }} />
      </div>
    </div>
  );
}
