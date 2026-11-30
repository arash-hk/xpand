"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ItemCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { branchScope, requireAdmin, type CurrentUser } from "@/lib/auth";
import { FieldError, int, text, toFormState, tomanToRial, type FormState } from "@/lib/forms";
import { addCharge, approveInvoice, generateDrafts, reissueInvoice, removeCharge, voidInvoice, waiveLateFee } from "@/lib/invoicing";

async function scopedInvoice(admin: CurrentUser, id: string) {
  return db.invoice.findFirst({ where: { id, ...branchScope(admin) }, select: { id: true, status: true } });
}

export type GenerateState = { error?: string; ok?: string } | undefined;

/** Builds this branch's drafts for a Jalali month ("1405-09"). */
export async function generateDraftsAction(_prev: GenerateState, fd: FormData): Promise<GenerateState> {
  const admin = await requireAdmin();
  const branchId = branchScope(admin).branchId;
  if (!branchId) return { error: "اول از بالای منو یک شعبه انتخاب کنید." };
  const m = String(fd.get("month") ?? "").match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return { error: "ماه نامعتبر است." };
  const r = await generateDrafts({ branchId, jy: Number(m[1]), jm: Number(m[2]), actorId: admin.id });
  revalidatePath("/admin/invoices");
  if (!r.created && !r.added) return { ok: "همه‌ی قراردادهای این ماه قبلاً فاکتور دارند." };
  return { ok: `${r.created.toLocaleString("fa-IR")} پیش‌نویس جدید ساخته شد${r.added ? ` و ${r.added.toLocaleString("fa-IR")} آیتم به پیش‌نویس‌های موجود اضافه شد` : ""}.` };
}

/** Approves the drafts ticked in the approval queue. */
export async function approveSelectedAction(fd: FormData) {
  const admin = await requireAdmin();
  const ids = fd.getAll("ids").map(String);
  const allowed = await db.invoice.findMany({ where: { id: { in: ids }, status: "DRAFT", ...branchScope(admin) }, select: { id: true } });
  for (const { id } of allowed) await approveInvoice(id, admin.id);
  revalidatePath("/admin/invoices");
}

export async function approveOneAction(id: string) {
  const admin = await requireAdmin();
  if (!(await scopedInvoice(admin, id))) return;
  await approveInvoice(id, admin.id);
  revalidatePath(`/admin/invoices/${id}`);
}

export async function voidAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!(await scopedInvoice(admin, id))) return { error: "فاکتور پیدا نشد." };
  try {
    const reason = text(fd, "reason", { required: "دلیل را بنویسید", max: 300 })!;
    const mode = fd.get("mode");
    if (mode === "reissue") {
      const r = await reissueInvoice(id, reason, admin.id);
      if (!r.ok) return { error: r.error };
      redirect(`/admin/invoices/${r.id}`);
    }
    const r = await voidInvoice(id, reason, admin.id);
    if (!r.ok) return { error: r.error };
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/admin/invoices/${id}`);
  return { ok: "فاکتور باطل شد." };
}

const categories: ItemCategory[] = ["RENT", "MEETING_ROOM", "FOOD_DRINK", "PRINT", "OTHER"];

export async function addItemAction(invoiceId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const inv = await db.invoice.findFirst({ where: { id: invoiceId, ...branchScope(admin) }, select: { id: true, status: true, branchId: true } });
  if (!inv) return { error: "فاکتور پیدا نشد." };
  if (inv.status === "CANCELLED") return { error: "به فاکتور باطل‌شده آیتم اضافه نمی‌شود." };
  let moved = false;
  let targetId = inv.id;
  try {
    const catalogId = text(fd, "catalogId");
    const quantity = int(fd, "quantity", { min: 1, max: 999, fallback: 1 });
    let item: { category: ItemCategory; title: string; titleEn: string | null; unitPrice: bigint; taxable: boolean };
    if (catalogId) {
      const c = await db.catalogItem.findFirst({ where: { id: catalogId, branchId: inv.branchId, active: true } });
      if (!c) throw new FieldError("catalogId", "آیتم کاتالوگ پیدا نشد");
      item = { category: c.category, title: c.title, titleEn: c.titleEn, unitPrice: c.price, taxable: c.taxable };
    } else {
      const category = String(fd.get("category")) as ItemCategory;
      if (!categories.includes(category)) throw new FieldError("category", "دسته را انتخاب کنید");
      item = {
        category,
        title: text(fd, "title", { required: "عنوان را بنویسید یا از کاتالوگ انتخاب کنید", max: 120 })!,
        titleEn: text(fd, "titleEn", { max: 120 }),
        unitPrice: tomanToRial(fd, "unitPrice", { required: true }),
        taxable: fd.get("taxable") !== "off",
      };
      if (item.unitPrice <= 0n) throw new FieldError("unitPrice", "مبلغ را وارد کنید");
    }
    const r = await addCharge(inv.id, { ...item, quantity, amount: item.unitPrice * BigInt(quantity), description: text(fd, "description", { max: 200 }) }, admin.id);
    moved = r.moved;
    targetId = r.targetId;
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/admin/invoices/${inv.id}`);
  if (moved) revalidatePath(`/admin/invoices/${targetId}`);
  return { ok: moved ? "این فاکتور صادر شده؛ هزینه به پیش‌نویس ماه بعد همین عضو اضافه شد." : "آیتم اضافه شد." };
}

export async function removeItemAction(itemId: string) {
  const admin = await requireAdmin();
  const item = await db.invoiceItem.findFirst({ where: { id: itemId, invoice: branchScope(admin) }, select: { id: true } });
  if (!item) return;
  const r = await removeCharge(itemId, admin.id);
  if (r.ok) revalidatePath(`/admin/invoices/${r.invoiceId}`);
}

export async function waiveAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!(await scopedInvoice(admin, id))) return { error: "فاکتور پیدا نشد." };
  try {
    const reason = text(fd, "reason", { required: "دلیل بخشش را بنویسید", max: 300 })!;
    const r = await waiveLateFee(id, reason, admin.id);
    if (!r.ok) return { error: r.error };
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/admin/invoices/${id}`);
  return { ok: "جریمه بخشیده شد و دیگر اضافه نمی‌شود." };
}
