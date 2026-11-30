// Online payment gateway behind one interface. PAYMENT_GATEWAY selects the provider:
//   mock → a local "bank page" (/pay/mock/<authority>) that can succeed or fail, for demos.
// A real provider (Zarinpal, IDPay, a bank PSP…) implements start() and verify() the same way.
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { planAllocation, confirmPayment } from "@/lib/payments";

interface Gateway {
  name: string;
  start(opts: { authority: string; amount: bigint; description: string; callbackUrl: string }): Promise<{ redirectUrl: string }>;
  /** Server-side check with the provider that the money really arrived. */
  verify(opts: { authority: string; amount: bigint; status: string | null }): Promise<{ ok: boolean; reference?: string }>;
}

const mockGateway: Gateway = {
  name: "mock",
  async start({ authority }) {
    return { redirectUrl: `/pay/mock/${authority}` };
  },
  async verify({ status }) {
    return status === "OK" ? { ok: true, reference: `MOCK-${Math.floor(100000000 + Math.random() * 899999999)}` } : { ok: false };
  },
};

function gateway(): Gateway {
  const name = process.env.PAYMENT_GATEWAY ?? "mock";
  if (name === "mock") return mockGateway;
  throw new Error(`Payment gateway "${name}" is not implemented yet`);
}

/** Largest amount one card transaction may carry (Shaparak limits). Bigger bills are paid in parts or by transfer. */
export const gatewayMaxRial = () => BigInt(process.env.PAYMENT_MAX_RIAL ?? "500000000"); // 50M toman

export async function startOnlinePayment(opts: { userId: string; invoiceId: string; amount: bigint; appUrl: string }) {
  const inv = await db.invoice.findUnique({ where: { id: opts.invoiceId }, select: { id: true, userId: true, branchId: true, number: true, total: true, paidAmount: true, status: true } });
  if (!inv || inv.userId !== opts.userId) return { ok: false as const, error: "فاکتور پیدا نشد." };
  if (!["SENT", "PARTIALLY_PAID", "OVERDUE"].includes(inv.status)) return { ok: false as const, error: "این فاکتور قابل پرداخت نیست." };
  const remaining = inv.total - inv.paidAmount;
  if (opts.amount <= 0n || opts.amount > remaining) return { ok: false as const, error: "مبلغ باید بیشتر از صفر و حداکثر برابر مانده باشد." };
  if (opts.amount > gatewayMaxRial()) return { ok: false as const, error: `سقف هر تراکنش ${(gatewayMaxRial() / 10n).toLocaleString("fa-IR")} تومان است؛ در چند مرحله پرداخت کنید یا حواله بزنید.` };

  const authority = randomUUID();
  const g = gateway();
  const { plan } = await planAllocation(db, inv.userId, opts.amount, [inv.id]);
  const payment = await db.payment.create({
    data: { branchId: inv.branchId, userId: inv.userId, amount: opts.amount, method: "GATEWAY", status: "PENDING", paidAt: new Date(), gatewayAuthority: authority, submittedById: opts.userId, allocations: { create: plan } },
  });
  await audit(db, { userId: opts.userId, action: "payment.gateway.start", entity: "Payment", entityId: payment.id, after: { amount: opts.amount, invoice: inv.number, gateway: g.name } });
  const { redirectUrl } = await g.start({ authority, amount: opts.amount, description: `فاکتور ${inv.number}`, callbackUrl: `${opts.appUrl}/api/pay/callback` });
  return { ok: true as const, redirectUrl };
}

/**
 * Gateway callback. Idempotent: the authority is unique and a payment is settled at most once,
 * so a refreshed or replayed callback never pays twice.
 */
export async function settleOnlinePayment(authority: string, status: string | null) {
  const p = await db.payment.findUnique({ where: { gatewayAuthority: authority } });
  if (!p) return { ok: false as const, error: "تراکنش پیدا نشد." };
  if (p.status === "CONFIRMED") return { ok: true as const, already: true };
  if (p.status !== "PENDING") return { ok: false as const, error: "این تراکنش قبلاً ناموفق ثبت شده است." };
  const v = await gateway().verify({ authority, amount: p.amount, status });
  if (!v.ok) {
    await db.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "FAILED" } });
    await audit(db, { userId: null, action: "payment.gateway.failed", entity: "Payment", entityId: p.id });
    return { ok: false as const, error: "پرداخت انجام نشد. اگر مبلغی کسر شده، طبق قوانین بانک تا ۷۲ ساعت برمی‌گردد." };
  }
  await db.payment.update({ where: { id: p.id }, data: { reference: v.reference, paidAt: new Date() } });
  const r = await confirmPayment(p.id, null);
  return r.ok ? { ok: true as const, already: false } : { ok: false as const, error: r.error };
}
