// Running account for one member or a whole brand: issued invoices add, confirmed payments subtract.
import Link from "next/link";
import { db } from "@/lib/db";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { jalaliMonthLabel, jalaliMonthOf } from "@/lib/jalali";
import { Card, Code, Table } from "@/components/ui";

type Row = { at: Date; kind: "invoice" | "payment"; id: string; label: React.ReactNode; who: string; debit: bigint; credit: bigint };

export async function Ledger({ userIds, title = "حساب جاری", showWho }: { userIds: string[]; title?: string; showWho?: boolean }) {
  const [invoices, payments] = await Promise.all([
    db.invoice.findMany({ where: { userId: { in: userIds }, status: { notIn: ["DRAFT", "CANCELLED"] } }, include: { user: true } }),
    db.payment.findMany({ where: { userId: { in: userIds }, status: "CONFIRMED" }, include: { user: true } }),
  ]);
  const rows: Row[] = [
    ...invoices.map((i) => ({
      at: i.issueDate ?? i.createdAt,
      kind: "invoice" as const,
      id: i.id,
      label: (
        <Link href={`/admin/invoices/${i.id}`} className="flex flex-wrap items-center gap-2 hover:text-brand-600">
          فاکتور {jalaliMonthLabel(...jalaliMonthOf(i.periodStart))} <Code>{i.number}</Code>
        </Link>
      ),
      who: fullName(i.user),
      debit: i.total,
      credit: 0n,
    })),
    ...payments.map((p) => ({
      at: p.paidAt,
      kind: "payment" as const,
      id: p.id,
      label: <span>پرداخت{p.reference ? <span className="text-xs text-ink-3"> · پیگیری {p.reference}</span> : null}</span>,
      who: fullName(p.user),
      debit: 0n,
      credit: p.amount,
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const withBalance: (Row & { balance: bigint })[] = [];
  for (const r of rows) withBalance.push({ ...r, balance: (withBalance.at(-1)?.balance ?? 0n) + r.debit - r.credit });
  const balance = withBalance.at(-1)?.balance ?? 0n;
  const shown = withBalance.slice(-24).reverse(); // newest first, last 24 movements

  return (
    <Card flush>
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-4">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <span className="text-sm text-ink-2">
          مانده: <b className={`tabular text-base ${balance > 0n ? "text-danger" : "text-success"}`}>{formatMoney(balance < 0n ? -balance : balance)}</b>{" "}
          <span className="text-xs">{balance > 0n ? "بدهکار" : balance < 0n ? "بستانکار" : "تسویه"}</span>
        </span>
      </div>
      <Table head={["تاریخ", "شرح", ...(showWho ? ["عضو"] : []), "بدهکار", "بستانکار", "مانده"]} empty={!shown.length} emptyText="هنوز فاکتور یا پرداختی ثبت نشده." minWidth={640}>
        {shown.map((r) => (
          <tr key={`${r.kind}-${r.id}`}>
            <td className="tabular text-ink-2">{formatJalali(r.at)}</td>
            <td>{r.label}</td>
            {showWho && <td className="text-ink-2">{r.who}</td>}
            <td className="tabular">{r.debit ? formatMoney(r.debit) : "—"}</td>
            <td className="tabular text-success">{r.credit ? formatMoney(r.credit) : "—"}</td>
            <td className={`tabular font-semibold ${r.balance > 0n ? "text-danger" : "text-ink"}`}>{formatMoney(r.balance < 0n ? -r.balance : r.balance)}</td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
