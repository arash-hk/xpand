// Pure billing rules — no database access here, so they are easy to test.

export type LateFeeRules = {
  enabled: boolean;
  dailyBp: number; // basis points per day, 100 = 1%
  graceDays: number;
  capPercent: number | null; // max total fee as % of the base
};

export type ItemLike = { amount: bigint; taxable: boolean; category?: string };

const DAY = 24 * 60 * 60 * 1000;

/** Totals for an invoice. Late fees are not taxed and are tracked separately. */
export function computeTotals(items: ItemLike[], taxPercent: number) {
  const regular = items.filter((i) => i.category !== "LATE_FEE");
  const lateFeeAmount = items.filter((i) => i.category === "LATE_FEE").reduce((s, i) => s + i.amount, 0n);
  const subtotal = regular.reduce((s, i) => s + i.amount, 0n);
  const taxableAmount = regular.filter((i) => i.taxable).reduce((s, i) => s + i.amount, 0n);
  const taxAmount = (taxableAmount * BigInt(taxPercent)) / 100n;
  return {
    subtotal,
    taxableAmount,
    taxAmount,
    lateFeeAmount,
    total: subtotal + taxAmount + lateFeeAmount,
  };
}

/** Whole days late after the grace period (0 if not late). */
export function daysLate(dueDate: Date, asOf: Date, graceDays: number): number {
  const diff = Math.floor((asOf.getTime() - dueDate.getTime()) / DAY);
  return Math.max(0, diff - graceDays);
}

/**
 * Late fee for an invoice as of a date. `base` comes from lateFeeBase(): the unpaid part of the
 * subtotal, tax excluded (XPand manager, 2026-11-30). Grows daily; optional grace days and cap.
 */
export function computeLateFee(opts: {
  base: bigint;
  dueDate: Date;
  asOf: Date;
  rules: LateFeeRules;
}): { days: number; fee: bigint } {
  const { base, dueDate, asOf, rules } = opts;
  if (!rules.enabled || base <= 0n) return { days: 0, fee: 0n };
  const days = daysLate(dueDate, asOf, rules.graceDays);
  if (days === 0) return { days: 0, fee: 0n };
  let fee = (base * BigInt(rules.dailyBp) * BigInt(days)) / 10_000n;
  if (rules.capPercent != null) {
    const cap = (base * BigInt(rules.capPercent)) / 100n;
    if (fee > cap) fee = cap;
  }
  return { days, fee };
}

/**
 * Unpaid principal the late fee is charged on: tax and earlier late fees are excluded.
 * A partial payment is spread over principal and tax in proportion.
 */
export function lateFeeBase(inv: { subtotal: bigint; taxAmount: bigint; paidAmount: bigint }): bigint {
  const gross = inv.subtotal + inv.taxAmount;
  if (gross <= 0n) return 0n;
  const unpaid = gross - inv.paidAmount;
  if (unpaid <= 0n) return 0n;
  return (unpaid * inv.subtotal) / gross;
}

/** Status after a payment/fee change. */
export function deriveStatus(inv: {
  status: string;
  total: bigint;
  paidAmount: bigint;
  dueDate: Date | null;
  asOf: Date;
}): "SENT" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" {
  if (inv.paidAmount >= inv.total && inv.total > 0n) return "PAID";
  const overdue = inv.dueDate != null && inv.asOf.getTime() > inv.dueDate.getTime();
  if (overdue) return "OVERDUE";
  return inv.paidAmount > 0n ? "PARTIALLY_PAID" : "SENT";
}

/** Prorate a monthly price for a partial period (by days). */
export function prorate(monthly: bigint, from: Date, to: Date, periodStart: Date, periodEnd: Date): bigint {
  const total = Math.round((periodEnd.getTime() - periodStart.getTime()) / DAY) + 1;
  const s = Math.max(from.getTime(), periodStart.getTime());
  const e = Math.min(to.getTime(), periodEnd.getTime());
  if (e < s) return 0n;
  const used = Math.round((e - s) / DAY) + 1;
  return (monthly * BigInt(used)) / BigInt(total);
}

export function invoiceNumber(branchCode: string, jYear: number, seq: number): string {
  return `${branchCode}-${jYear}-${String(seq).padStart(5, "0")}`;
}
