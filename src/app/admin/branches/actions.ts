"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth";
import { FieldError, isUniqueError, mobile, text, toFormState, type FormState } from "@/lib/forms";

export async function createBranch(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  let id: string;
  try {
    const code = (text(fd, "code", { required: "کد شعبه را وارد کنید", max: 6 }) ?? "").toUpperCase();
    if (!/^[A-Z]{2,6}$/.test(code)) throw new FieldError("code", "کد ۲ تا ۶ حرف انگلیسی، مثل VNK");
    const data = {
      code,
      name: text(fd, "name", { required: "نام شعبه را وارد کنید", max: 80 })!,
      nameEn: text(fd, "nameEn", { max: 80 }),
      address: text(fd, "address", { max: 300 }),
      phone: text(fd, "phone", { max: 40 }),
    };
    // New branches start from the first branch's billing defaults; adjust them in branch settings.
    const template = await db.branch.findFirst({ orderBy: { createdAt: "asc" } });
    const b = await db.$transaction(async (tx) => {
      const created = await tx.branch.create({
        data: {
          ...data,
          issuerName: template?.issuerName,
          taxPercent: template?.taxPercent ?? 10,
          paymentTermDays: template?.paymentTermDays ?? 7,
          meetingRoomHourly: template?.meetingRoomHourly ?? 9_000_000n,
          invoiceNotice: template?.invoiceNotice,
          lateFeeEnabled: false, // never on by default: the clause must be in members' contracts first
        },
      });
      await audit(tx, { userId: admin.id, action: "branch.create", entity: "Branch", entityId: created.id, after: created });
      return created;
    });
    id = b.id;
  } catch (e) {
    if (isUniqueError(e)) return { fieldErrors: { code: "این کد قبلاً برای شعبه‌ی دیگری ثبت شده" } };
    return toFormState(e);
  }
  redirect(`/admin/branches/${id}`);
}

/** Adds a branch admin: creates the person, or promotes an existing user of the same branch. */
export async function addBranchAdmin(branchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  try {
    if (!(await db.branch.findUnique({ where: { id: branchId }, select: { id: true } }))) return { error: "شعبه پیدا نشد." };
    const m = mobile(fd);
    const existing = await db.user.findUnique({ where: { mobile: m } });
    if (existing) {
      if (existing.role === "SUPER_ADMIN") throw new FieldError("mobile", "این شماره متعلق به سوپر ادمین است");
      if (existing.branchId !== branchId) throw new FieldError("mobile", "این شماره در شعبه‌ی دیگری ثبت شده");
      await db.$transaction(async (tx) => {
        const after = await tx.user.update({ where: { id: existing.id }, data: { role: "BRANCH_ADMIN", active: true } });
        await audit(tx, { userId: admin.id, action: "branch.admin.add", entity: "User", entityId: existing.id, before: existing, after });
      });
    } else {
      const data = {
        firstName: text(fd, "firstName", { required: "نام را وارد کنید", max: 60 })!,
        lastName: text(fd, "lastName", { required: "نام خانوادگی را وارد کنید", max: 60 })!,
        mobile: m,
      };
      await db.$transaction(async (tx) => {
        const u = await tx.user.create({ data: { ...data, role: "BRANCH_ADMIN", branchId } });
        await audit(tx, { userId: admin.id, action: "branch.admin.add", entity: "User", entityId: u.id, after: u });
      });
    }
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/admin/branches/${branchId}`);
  return { ok: "ادمین اضافه شد. با همین شماره و کد پیامکی وارد می‌شود." };
}

/** Turns a branch admin's access off or back on (the person record stays for the audit trail). */
export async function setAdminActive(userId: string, active: boolean) {
  const admin = await requireSuperAdmin();
  const before = await db.user.findUnique({ where: { id: userId } });
  if (!before || before.role !== "BRANCH_ADMIN") return;
  await db.$transaction(async (tx) => {
    const after = await tx.user.update({ where: { id: userId }, data: { active } });
    await audit(tx, { userId: admin.id, action: active ? "branch.admin.enable" : "branch.admin.disable", entity: "User", entityId: userId, before, after });
  });
  if (before.branchId) revalidatePath(`/admin/branches/${before.branchId}`);
}
