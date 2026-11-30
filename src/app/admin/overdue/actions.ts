"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { runDailyJobs, type DailyResult } from "@/lib/jobs";
import { sendSms } from "@/lib/sms";
import { smsText } from "@/lib/sms-templates";
import { audit } from "@/lib/audit";

export type RunState = { result?: DailyResult; error?: string } | undefined;

/** Runs tonight's jobs now for the branches this admin manages (useful for demos and catch-up). */
export async function runJobsAction(): Promise<RunState> {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  const branchIds = scope.branchId ? [scope.branchId] : (await db.branch.findMany({ select: { id: true } })).map((b) => b.id);
  const result = await runDailyJobs({ branchIds, actorId: admin.id });
  revalidatePath("/admin/overdue");
  return { result };
}

/** One manual reminder to a member about all their overdue invoices. */
export async function remindMemberAction(userId: string) {
  const admin = await requireAdmin();
  const invoices = await db.invoice.findMany({ where: { userId, status: "OVERDUE", ...branchScope(admin) }, include: { user: { select: { mobile: true } } }, orderBy: { dueDate: "asc" } });
  if (!invoices.length) return;
  const remaining = invoices.reduce((s, i) => s + (i.total - i.paidAmount), 0n);
  const today = new Date().toISOString().slice(0, 10);
  await sendSms({ kind: "OVERDUE_REMINDER", to: invoices[0].user.mobile, invoiceId: invoices[0].id, tag: `manual:${today}`, body: smsText.manualOverdue(invoices.length, remaining) });
  await audit(db, { userId: admin.id, action: "sms.manual_reminder", entity: "User", entityId: userId, after: { invoices: invoices.length, remaining } });
  revalidatePath("/admin/overdue");
}
