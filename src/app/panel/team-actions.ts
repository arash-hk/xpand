"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireMember } from "@/lib/auth";
import { FieldError, isUniqueError, mobile, text, toFormState, type FormState } from "@/lib/forms";

/** Brand manager asks to add a teammate; the person stays inactive until a branch admin approves. */
export async function requestTeammateAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMember();
  if (me.role !== "COMPANY_ADMIN" || !me.companyId || !me.branchId) return { error: "فقط مدیر برند می‌تواند عضو اضافه کند." };
  try {
    const data = {
      firstName: text(fd, "firstName", { required: "نام را بنویسید", max: 60 })!,
      lastName: text(fd, "lastName", { required: "نام خانوادگی را بنویسید", max: 60 })!,
      mobile: mobile(fd),
    };
    const u = await db.user.create({ data: { ...data, role: "MEMBER", branchId: me.branchId, companyId: me.companyId, active: false, approvalPending: true } });
    await audit(db, { userId: me.id, action: "member.request", entity: "User", entityId: u.id, after: data });
  } catch (e) {
    if (isUniqueError(e)) return { fieldErrors: { mobile: "این شماره قبلاً ثبت شده" } };
    return toFormState(e);
  }
  revalidatePath("/panel");
  return { ok: "درخواست ثبت شد؛ بعد از تأیید ادمین شعبه، عضو می‌تواند با همین شماره وارد شود." };
}

export async function saveProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMember();
  try {
    const email = text(fd, "email", { max: 120 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FieldError("email", "ایمیل معتبر نیست");
    const before = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { email: true } });
    await db.user.update({ where: { id: me.id }, data: { email } });
    await audit(db, { userId: me.id, action: "profile.update", entity: "User", entityId: me.id, before, after: { email } });
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/panel/profile");
  return { ok: "ذخیره شد." };
}
