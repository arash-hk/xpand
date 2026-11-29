import { Suspense } from "react";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { formatJalali } from "@/lib/format";
import { Badge, Card, Loading, PageHeader, Table } from "@/components/ui";

export default function SmsPage() {
  return (
    <>
      <PageHeader title="پیامک‌ها" sub="۱۰۰ پیامک آخر. در حالت دمو (mock) پیامک واقعی ارسال نمی‌شود و فقط اینجا ثبت می‌شود." />
      <Suspense fallback={<Loading />}>
        <Logs />
      </Suspense>
    </>
  );
}

const time = new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" });

async function Logs() {
  const admin = await requireAdmin();
  // SmsLog has no branch: limit a branch admin to messages sent to people of their branch.
  const scope = branchScope(admin);
  const mobiles = scope.branchId ? (await db.user.findMany({ where: scope, select: { mobile: true } })).map((u) => u.mobile) : null;
  const logs = await db.smsLog.findMany({
    where: mobiles ? { to: { in: mobiles } } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <Card>
      <Table head={["زمان", "گیرنده", "نوع", "متن", "وضعیت"]} empty={logs.length === 0}>
        {logs.map((l) => (
          <tr key={l.id} className="border-t border-brand-50 align-top">
            <td className="py-2 text-xs whitespace-nowrap">
              {formatJalali(l.createdAt)} {time.format(l.createdAt)}
            </td>
            <td dir="ltr" className="text-right font-mono text-xs">
              {l.to}
            </td>
            <td className="text-xs">{l.kind}</td>
            <td className="max-w-md">{l.body}</td>
            <td>
              <Badge tone={l.status === "SENT" ? "green" : l.status === "FAILED" ? "red" : "gray"}>{l.status}</Badge>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
