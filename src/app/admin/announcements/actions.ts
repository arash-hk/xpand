"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, requireAdmin, resolveBranchId } from "@/lib/auth";
import { checkbox, FieldError, jalaliDate, text, toFormState, type FormState } from "@/lib/forms";
import { sendSms } from "@/lib/sms";

export async function saveAnnouncement(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  let savedId: string;
  let smsCount = 0;
  try {
    const before = id ? await db.announcement.findFirst({ where: { id, ...branchScope(admin) } }) : null;
    if (id && !before) return { error: "اطلاعیه پیدا نشد." };
    const branchId = before?.branchId ?? (await resolveBranchId(admin, text(fd, "branchId")));
    if (!branchId) throw new FieldError("title", "اول از بالای منو یک شعبه انتخاب کنید");
    const publish = jalaliDate(fd, "publishAt");
    const expires = jalaliDate(fd, "expiresAt");
    const data = {
      title: text(fd, "title", { required: "عنوان را بنویسید", max: 120 })!,
      body: text(fd, "body", { required: "متن را بنویسید", max: 2000 })!,
      pinned: checkbox(fd, "pinned"),
      sendSms: checkbox(fd, "sendSms"),
      publishAt: publish ?? before?.publishAt ?? new Date(),
      expiresAt: expires ? new Date(expires.getTime() + 86_400_000 - 1) : null, // end of that day
    };
    if (data.expiresAt && data.expiresAt <= data.publishAt) throw new FieldError("expiresAt", "انقضا باید بعد از انتشار باشد");
    const a = await db.$transaction(async (tx) => {
      const row = before ? await tx.announcement.update({ where: { id: before.id }, data }) : await tx.announcement.create({ data: { ...data, branchId, createdById: admin.id } });
      await audit(tx, { userId: admin.id, action: before ? "announcement.update" : "announcement.create", entity: "Announcement", entityId: row.id, after: { title: row.title, sendSms: row.sendSms } });
      return row;
    });
    savedId = a.id;
    // SMS goes out once, when the announcement is published with "send SMS" ticked.
    const alreadySent = await db.smsLog.count({ where: { tag: `announcement:${a.id}` } });
    if (a.sendSms && a.publishAt <= new Date() && !alreadySent) {
      const people = await db.user.findMany({ where: { branchId, active: true, role: { in: ["MEMBER", "COMPANY_ADMIN"] } }, select: { mobile: true } });
      for (const p of people) await sendSms({ kind: "ANNOUNCEMENT", to: p.mobile, tag: `announcement:${a.id}`, body: `${a.title}: ${a.body.slice(0, 120)} — اکسپند` }).catch(() => {});
      smsCount = people.length;
    }
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/panel");
  if (!id) redirect(`/admin/announcements/${savedId}`);
  return { ok: smsCount ? `ذخیره شد و برای ${smsCount.toLocaleString("fa-IR")} عضو پیامک شد.` : "ذخیره شد." };
}

export async function deleteAnnouncement(id: string) {
  const admin = await requireAdmin();
  const a = await db.announcement.findFirst({ where: { id, ...branchScope(admin) } });
  if (!a) return;
  await db.$transaction(async (tx) => {
    await tx.announcement.delete({ where: { id } });
    await audit(tx, { userId: admin.id, action: "announcement.delete", entity: "Announcement", entityId: id, before: { title: a.title } });
  });
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}
