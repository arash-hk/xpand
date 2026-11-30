import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { addJalaliMonths, daysFromNow, jalaliMonthLabel, jalaliMonthOf, jalaliMonthRange, toLatinDigits } from "@/lib/jalali";
import { Avatar, Card, Code, EmptyState, PageHeader, Table, Toolbar } from "@/components/ui";
import { TableSkeleton } from "@/components/skeleton";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { LinkTabs } from "@/components/tabs";
import { SearchBox } from "@/components/search-box";
import { approveSelectedAction } from "./actions";
import { InvoiceStatusBadge } from "./status";
import { ApproveSelected, GenerateDrafts, SelectAll } from "./invoices-ui";

export default function InvoicesPage(props: PageProps<"/admin/invoices">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Invoices searchParams={props.searchParams} />
    </Suspense>
  );
}

const tabs = { draft: "پیش‌نویس", open: "باز", due: "سررسید ۷ روز", overdue: "معوق", paid: "پرداخت‌شده", cancelled: "باطل", all: "همه" } as const;
type Tab = keyof typeof tabs;

const tabWhere = (t: Tab): Prisma.InvoiceWhereInput => {
  const map: Record<Tab, Prisma.InvoiceWhereInput> = {
    draft: { status: "DRAFT" },
    open: { status: { in: ["SENT", "PARTIALLY_PAID", "APPROVED"] } },
    due: { status: { in: ["SENT", "PARTIALLY_PAID"] }, dueDate: { lte: daysFromNow(7) } },
    overdue: { status: "OVERDUE" },
    paid: { status: "PAID" },
    cancelled: { status: "CANCELLED" },
    all: {},
  };
  return map[t];
};

async function Invoices({ searchParams }: { searchParams: PageProps<"/admin/invoices">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const t = one(sp.status) as Tab | undefined;
  const tab: Tab = t && t in tabs ? t : "draft";
  const q = one(sp.q)?.trim();
  const page = pageFrom(sp.page);
  const [cy, cm] = jalaliMonthOf(new Date());
  const mm = one(sp.month)?.match(/^(\d{4})-(\d{1,2})$/);
  const month: [number, number] | null = one(sp.month) === "all" ? null : mm ? [Number(mm[1]), Number(mm[2])] : [cy, cm];
  const monthKey = (m: [number, number]) => `${m[0]}-${m[1]}`;

  const base: Prisma.InvoiceWhereInput = { ...branchScope(admin) };
  if (month) base.periodStart = jalaliMonthRange(...month).start;
  if (q) {
    base.OR = [
      { number: { contains: toLatinDigits(q), mode: "insensitive" } },
      { user: { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { mobile: { contains: toLatinDigits(q) } }] } },
      { user: { company: { brandName: { contains: q, mode: "insensitive" } } } },
    ];
  }
  const keys = Object.keys(tabs) as Tab[];
  const where = { ...base, ...tabWhere(tab) };
  const [counts, total, invoices] = await Promise.all([
    Promise.all(keys.map((k) => db.invoice.count({ where: { ...base, ...tabWhere(k) } }))),
    db.invoice.count({ where }),
    db.invoice.findMany({
      where,
      include: { user: { include: { company: { select: { brandName: true } } } }, branch: { select: { code: true } }, _count: { select: { items: true } } },
      orderBy: tab === "draft" ? [{ user: { lastName: "asc" } }] : [{ issueDate: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const isDraftTab = tab === "draft";
  const keep = { q, month: month ? monthKey(month) : "all" };
  const monthHref = (m: [number, number] | null) => {
    const p = new URLSearchParams(Object.entries({ status: tab, q, month: m ? monthKey(m) : "all" }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/invoices?${p}`;
  };
  const target = month ?? [cy, cm];

  const rows = invoices.map((i) => (
    <tr key={i.id}>
      {isDraftTab && (
        <td className="w-10">
          <input type="checkbox" name="ids" value={i.id} aria-label={`انتخاب فاکتور ${fullName(i.user)}`} className="size-4 accent-brand-600" />
        </td>
      )}
      <td>
        <Link href={`/admin/invoices/${i.id}`}>{i.status === "DRAFT" ? <span className="text-xs text-ink-3">بدون شماره</span> : <Code>{i.number}</Code>}</Link>
      </td>
      <td>
        <Link href={`/admin/invoices/${i.id}`} className="flex items-center gap-2.5">
          <Avatar name={fullName(i.user)} size="sm" />
          <span>
            <span className="block font-semibold text-ink hover:text-brand-600">{fullName(i.user)}</span>
            <span className="block text-xs text-ink-3">
              {i.user.company?.brandName ?? "عضو مستقل"}
              {!branchScope(admin).branchId && ` · ${i.branch.code}`}
            </span>
          </span>
        </Link>
      </td>
      <td className="text-ink-2">{jalaliMonthLabel(...jalaliMonthOf(i.periodStart))}</td>
      <td className="tabular font-medium">{formatMoney(i.total)}</td>
      <td className={`tabular ${i.total - i.paidAmount > 0n && i.status !== "DRAFT" && i.status !== "CANCELLED" ? "font-semibold text-danger" : "text-ink-3"}`}>
        {i.status === "DRAFT" || i.status === "CANCELLED" ? "—" : formatMoney(i.total - i.paidAmount)}
      </td>
      <td className="tabular text-ink-2">{i.dueDate ? formatJalali(i.dueDate) : "—"}</td>
      <td>
        <InvoiceStatusBadge status={i.status} />
      </td>
    </tr>
  ));

  const table = (
    <Table head={[...(isDraftTab ? [<SelectAll key="all" count={invoices.length} />] : []), "شماره", "صورتحساب به نام", "دوره", "جمع کل", "مانده", "سررسید", "وضعیت"]} minWidth={880}>
      {rows}
    </Table>
  );

  return (
    <>
      <PageHeader
        title="فاکتورها"
        sub="پیش‌نویس‌ها روز ۱ام هر ماه برای همان ماه ساخته می‌شوند؛ با تأیید، شماره می‌خورند و برای عضو پیامک می‌شوند."
        action={<GenerateDrafts month={monthKey(target)} label={jalaliMonthLabel(...target)} disabledReason={branchScope(admin).branchId ? undefined : "اول یک شعبه را از بالای منو انتخاب کنید"} />}
      />
      <Card flush>
        <Toolbar>
          <LinkTabs base="/admin/invoices" param="status" active={tab} keep={keep} items={keys.map((k, i) => ({ value: k, label: tabs[k], count: counts[i] }))} />
        </Toolbar>
        <div className="-mt-1 flex flex-wrap items-center gap-3 px-4 pb-4">
          <nav aria-label="ماه" className="flex items-center gap-1 rounded-xl border border-line p-1">
            <Link href={monthHref(addJalaliMonths(...target, -1))} aria-label="ماه قبل" className="rounded-lg p-1.5 text-ink-2 hover:bg-canvas">
              <ChevronRight className="size-4" />
            </Link>
            <span className="min-w-24 text-center text-sm font-semibold text-ink">{month ? jalaliMonthLabel(...month) : "همه‌ی ماه‌ها"}</span>
            <Link href={monthHref(addJalaliMonths(...target, 1))} aria-label="ماه بعد" className="rounded-lg p-1.5 text-ink-2 hover:bg-canvas">
              <ChevronLeft className="size-4" />
            </Link>
          </nav>
          <Link href={monthHref(month ? null : [cy, cm])} className="text-xs font-medium text-copper hover:underline">
            {month ? "همه‌ی ماه‌ها" : "ماه جاری"}
          </Link>
          <div className="ms-auto">
            <SearchBox q={q} keep={{ status: tab, month: keep.month }} placeholder="شماره، عضو یا برند" />
          </div>
        </div>
        {invoices.length === 0 ? (
          <EmptyState text={isDraftTab ? "پیش‌نویسی برای این ماه نیست. با دکمه‌ی بالا بسازید." : "فاکتوری در این دسته نیست."} />
        ) : isDraftTab ? (
          <form action={approveSelectedAction}>
            <div className="flex items-center justify-between gap-3 border-t border-line bg-subtle/60 px-5 py-2.5">
              <span className="text-xs text-ink-2">صف تأیید: بعد از بررسی، تیک بزنید و تأیید کنید.</span>
              <ApproveSelected />
            </div>
            {table}
          </form>
        ) : (
          table
        )}
        <Pager page={page} total={total} base="/admin/invoices" params={{ status: tab, ...keep }} label="فاکتور" />
      </Card>
    </>
  );
}
