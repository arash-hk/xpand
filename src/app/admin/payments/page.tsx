import { Suspense } from "react";
import Link from "next/link";
import { Paperclip, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, formatUsd, fullName } from "@/lib/format";
import { toLatinDigits } from "@/lib/jalali";
import { Avatar, Card, Code, EmptyState, LinkButton, PageHeader, Table, Toolbar } from "@/components/ui";
import { TableSkeleton } from "@/components/skeleton";
import { PAGE_SIZE, Pager, one, pageFrom } from "@/components/pager";
import { LinkTabs } from "@/components/tabs";
import { SearchBox } from "@/components/search-box";
import { PaymentStatusBadge, methodLabel } from "./labels";
import { ReviewPayment } from "./payments-ui";

export default function PaymentsPage(props: PageProps<"/admin/payments">) {
  return (
    <>
      <PageHeader
        title="پرداخت‌ها"
        sub="رسیدهایی که اعضا اعلام کرده‌اند را با حساب بانک چک و تأیید کنید. نرخ دلار روز پرداخت روی هر پرداخت ثبت می‌شود."
        action={
          <LinkButton href="/admin/payments/new" icon={<Plus />}>
            ثبت پرداخت
          </LinkButton>
        }
      />
      <Suspense fallback={<TableSkeleton />}>
        <Payments searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const tabs = { pending: "در انتظار تأیید", confirmed: "تأییدشده", rejected: "ردشده", all: "همه" } as const;
type Tab = keyof typeof tabs;
const statusOf: Record<Tab, Prisma.PaymentWhereInput> = { pending: { status: "PENDING" }, confirmed: { status: "CONFIRMED" }, rejected: { status: { in: ["REJECTED", "FAILED"] } }, all: {} };

async function Payments({ searchParams }: { searchParams: PageProps<"/admin/payments">["searchParams"] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const t = one(sp.status) as Tab | undefined;
  const tab: Tab = t && t in tabs ? t : "pending";
  const q = one(sp.q)?.trim();
  const page = pageFrom(sp.page);

  const base: Prisma.PaymentWhereInput = { ...branchScope(admin) };
  if (q) {
    base.OR = [
      { reference: { contains: toLatinDigits(q) } },
      { user: { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { mobile: { contains: toLatinDigits(q) } }] } },
    ];
  }
  const keys = Object.keys(tabs) as Tab[];
  const where = { ...base, ...statusOf[tab] };
  const [counts, total, payments] = await Promise.all([
    Promise.all(keys.map((k) => db.payment.count({ where: { ...base, ...statusOf[k] } }))),
    db.payment.count({ where }),
    db.payment.findMany({
      where,
      include: { user: { include: { company: { select: { brandName: true } } } }, allocations: { include: { invoice: { select: { id: true, number: true } } } } },
      orderBy: tab === "pending" ? { createdAt: "asc" } : { paidAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return (
    <Card flush>
      <Toolbar>
        <LinkTabs base="/admin/payments" param="status" active={tab} keep={{ q }} items={keys.map((k, i) => ({ value: k, label: tabs[k], count: counts[i] }))} />
        <div className="ms-auto">
          <SearchBox q={q} keep={{ status: tab }} placeholder="عضو، موبایل یا شماره پیگیری" />
        </div>
      </Toolbar>
      {payments.length === 0 ? (
        <EmptyState text={tab === "pending" ? "رسیدی در انتظار تأیید نیست." : "پرداختی پیدا نشد."} />
      ) : (
        <Table head={["عضو", "مبلغ", "تاریخ پرداخت", "روش", "فاکتور", "دلار", "وضعیت", ""]} minWidth={980}>
          {payments.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={`/admin/members/${p.userId}`} className="flex items-center gap-2.5">
                  <Avatar name={fullName(p.user)} size="sm" />
                  <span>
                    <span className="block font-semibold text-ink hover:text-brand-600">{fullName(p.user)}</span>
                    <span className="block text-xs text-ink-3">{p.user.company?.brandName ?? "عضو مستقل"}</span>
                  </span>
                </Link>
              </td>
              <td className="tabular font-semibold">{formatMoney(p.amount)}</td>
              <td className="tabular text-ink-2">{formatJalali(p.paidAt)}</td>
              <td className="text-ink-2">
                {methodLabel[p.method]}
                {p.reference && <span className="block font-mono text-[11px] text-ink-3" dir="ltr">#{p.reference}</span>}
              </td>
              <td>
                <div className="flex flex-wrap gap-1">
                  {p.allocations.length ? p.allocations.map((a) => (
                    <Link key={a.id} href={`/admin/invoices/${a.invoice.id}`}>
                      <Code>{a.invoice.number}</Code>
                    </Link>
                  )) : <span className="text-xs text-ink-3">اعتبار حساب</span>}
                </div>
              </td>
              <td className="tabular text-xs text-ink-2">{p.usdAmount ? formatUsd(p.usdAmount.toString()) : "—"}</td>
              <td>
                <PaymentStatusBadge status={p.status} />
                {p.rejectReason && <span className="mt-0.5 block max-w-40 truncate text-[11px] text-ink-3" title={p.rejectReason}>{p.rejectReason}</span>}
              </td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  {p.receiptUrl && (
                    <a href={`/receipts/${p.id}`} target="_blank" rel="noopener" className="rounded-lg p-1.5 text-ink-3 hover:bg-canvas hover:text-brand-600" title="رسید">
                      <Paperclip className="size-4" />
                    </a>
                  )}
                  {p.status === "PENDING" && <ReviewPayment id={p.id} />}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} total={total} base="/admin/payments" params={{ status: tab, q }} label="پرداخت" />
    </Card>
  );
}
