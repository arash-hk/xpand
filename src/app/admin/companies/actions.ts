"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, requireAdmin, resolveBranchId } from "@/lib/auth";
import { digits, FieldError, text, toFormState, type FormState } from "@/lib/forms";

export async function saveCompany(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  let saved: string;
  try {
    const before = id ? await db.company.findFirst({ where: { id, ...branchScope(admin) } }) : null;
    if (id && !before) return { error: "برند پیدا نشد." };
    const branchId = before?.branchId ?? (await resolveBranchId(admin, text(fd, "branchId")));
    if (!branchId) throw new FieldError("branchId", "شعبه را انتخاب کنید");

    const managerId = before ? text(fd, "managerId") : null;
    if (managerId && !(await db.user.findFirst({ where: { id: managerId, companyId: before!.id } }))) {
      throw new FieldError("managerId", "مدیر باید از اعضای همین برند باشد");
    }
    const data = {
      brandName: text(fd, "brandName", { required: "نام برند را وارد کنید", max: 80 })!,
      legalName: text(fd, "legalName", { max: 120 }),
      nationalId: digits(fd, "nationalId", { length: 11, label: "شناسه ملی" }),
      managerId,
    };

    saved = await db.$transaction(async (tx) => {
      const c = before ? await tx.company.update({ where: { id: before.id }, data }) : await tx.company.create({ data: { ...data, branchId } });
      // The manager's role follows the company record.
      if (before && before.managerId !== managerId) {
        if (before.managerId) await tx.user.updateMany({ where: { id: before.managerId, role: "COMPANY_ADMIN" }, data: { role: "MEMBER" } });
        if (managerId) await tx.user.update({ where: { id: managerId }, data: { role: "COMPANY_ADMIN" } });
      }
      await audit(tx, { userId: admin.id, action: before ? "company.update" : "company.create", entity: "Company", entityId: c.id, before, after: c });
      return c.id;
    });
  } catch (e) {
    return toFormState(e);
  }
  if (!id) redirect(`/admin/companies/${saved}`);
  return { ok: "ذخیره شد." };
}
