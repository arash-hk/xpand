"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, editableRoles, requireAdmin, resolveBranchId } from "@/lib/auth";
import { checkbox, digits, FieldError, isUniqueError, mobile, text, toFormState, type FormState } from "@/lib/forms";

export async function saveMember(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  let saved: string;
  try {
    const allowed = editableRoles(admin.role);
    const before = id ? await db.user.findFirst({ where: { id, ...scope, role: { in: allowed } } }) : null;
    if (id && !before) return { error: "عضو پیدا نشد." };

    const branchId = before?.branchId ?? (await resolveBranchId(admin, text(fd, "branchId")));
    if (!branchId) throw new FieldError("branchId", "شعبه را انتخاب کنید");

    const role = String(fd.get("role") ?? "MEMBER") as Role;
    if (!allowed.includes(role)) throw new FieldError("role", "این نقش مجاز نیست");

    const companyId = text(fd, "companyId");
    if (companyId && !(await db.company.findFirst({ where: { id: companyId, branchId } }))) throw new FieldError("companyId", "برند در این شعبه نیست");
    if (role === "COMPANY_ADMIN" && !companyId) throw new FieldError("companyId", "مدیر برند باید به یک برند وصل باشد");

    const data = {
      firstName: text(fd, "firstName", { required: "نام را وارد کنید", max: 60 })!,
      lastName: text(fd, "lastName", { required: "نام خانوادگی را وارد کنید", max: 60 })!,
      mobile: mobile(fd),
      email: text(fd, "email", { max: 120 }),
      nationalId: digits(fd, "nationalId", { length: 10, label: "کد ملی" }),
      companyId,
      role,
      active: id ? checkbox(fd, "active") : true,
    };
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new FieldError("email", "ایمیل معتبر نیست");
    if (before && before.id === admin.id && (!data.active || data.role !== before.role)) {
      return { error: "نقش یا وضعیت حساب خودتان را نمی‌توانید تغییر دهید." };
    }

    saved = await db.$transaction(async (tx) => {
      const u = before
        ? await tx.user.update({ where: { id: before.id }, data })
        : await tx.user.create({ data: { ...data, branchId } });
      // A brand manager is recorded on the company too; demoting clears it.
      if (role === "COMPANY_ADMIN" && companyId) await tx.company.update({ where: { id: companyId }, data: { managerId: u.id } });
      if (before?.role === "COMPANY_ADMIN" && (role !== "COMPANY_ADMIN" || before.companyId !== companyId)) {
        await tx.company.updateMany({ where: { managerId: u.id, ...(role === "COMPANY_ADMIN" ? { id: { not: companyId! } } : {}) }, data: { managerId: null } });
      }
      await audit(tx, { userId: admin.id, action: before ? "member.update" : "member.create", entity: "User", entityId: u.id, before, after: u });
      return u.id;
    });
  } catch (e) {
    if (isUniqueError(e)) return { fieldErrors: { mobile: "این شماره موبایل قبلاً ثبت شده" } };
    return toFormState(e);
  }
  if (!id) redirect(`/admin/members/${saved}`);
  return { ok: "ذخیره شد." };
}

/** Approve or turn down a member that a brand manager asked to add. */
export async function decideRequestAction(id: string, approve: boolean) {
  const admin = await requireAdmin();
  const u = await db.user.findFirst({ where: { id, approvalPending: true, ...branchScope(admin) } });
  if (!u) return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { approvalPending: false, active: approve } });
    await audit(tx, { userId: admin.id, action: approve ? "member.request.approve" : "member.request.reject", entity: "User", entityId: id });
  });
  revalidatePath(`/admin/members/${id}`);
  revalidatePath("/admin/members");
}
