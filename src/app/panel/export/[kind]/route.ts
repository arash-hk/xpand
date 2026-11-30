// CSV (opens in Excel) of the member's own payments or bookings, optionally within a Jalali date range.
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hhmm } from "@/lib/bookings";
import { parseJalali, toJalaliInput } from "@/lib/jalali";

const methodFa: Record<string, string> = { BANK_TRANSFER: "حواله", CARD_TO_CARD: "کارت به کارت", GATEWAY: "درگاه", CASH: "نقدی", POS: "کارتخوان" };
const statusFa: Record<string, string> = { PENDING: "در انتظار", CONFIRMED: "تأییدشده", REJECTED: "ردشده", FAILED: "ناموفق", REQUESTED: "در انتظار", APPROVED: "تأییدشده", CANCELLED: "لغوشده", COMPLETED: "برگزارشده" };
const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(request: Request, ctx: RouteContext<"/panel/export/[kind]">) {
  const me = await getCurrentUser();
  if (!me) return new Response("Forbidden", { status: 403 });
  const { kind } = await ctx.params;
  const url = new URL(request.url);
  const from = parseJalali(url.searchParams.get("from") ?? "");
  const toDay = parseJalali(url.searchParams.get("to") ?? "");
  const to = toDay ? new Date(toDay.getTime() + 86_400_000) : null;
  const range = { ...(from ? { gte: new Date(from.getTime() - 3.5 * 3_600_000) } : {}), ...(to ? { lt: new Date(to.getTime() - 3.5 * 3_600_000) } : {}) };

  let rows: unknown[][];
  if (kind === "payments") {
    const list = await db.payment.findMany({ where: { userId: me.id, paidAt: range }, include: { allocations: { include: { invoice: { select: { number: true } } } } }, orderBy: { paidAt: "desc" } });
    rows = [["تاریخ", "مبلغ (تومان)", "روش", "شماره پیگیری", "فاکتور", "وضعیت", "معادل دلار"], ...list.map((p) => [toJalaliInput(p.paidAt), (p.amount / 10n).toString(), methodFa[p.method], p.reference, p.allocations.map((a) => a.invoice.number).join(" "), statusFa[p.status], p.usdAmount?.toString() ?? ""])];
  } else if (kind === "bookings") {
    const list = await db.booking.findMany({ where: { userId: me.id, startAt: range }, include: { space: true }, orderBy: { startAt: "desc" } });
    rows = [["تاریخ", "از", "تا", "اتاق", "موضوع", "هزینه (تومان)", "وضعیت"], ...list.map((b) => [toJalaliInput(b.startAt), hhmm(b.startAt), hhmm(b.endAt), b.space.name ?? b.space.code, b.title, (b.price / 10n).toString(), statusFa[b.status]])];
  } else {
    return new Response("Not found", { status: 404 });
  }
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n"); // BOM so Excel reads UTF-8
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="xpand-${kind}.csv"`, "Cache-Control": "private, no-store" } });
}
