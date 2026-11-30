"use server";
import { redirect } from "next/navigation";
import type { SpaceType } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, requireAdmin, resolveBranchId } from "@/lib/auth";
import { checkbox, FieldError, int, isUniqueError, text, toFormState, tomanToRial, type FormState } from "@/lib/forms";
import { spaceTypes } from "./labels";
import { deleteStoredFile, detectType, MAX_UPLOAD_BYTES, saveFile } from "@/lib/storage";

export async function saveSpace(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  let saved: string;
  try {
    const before = id ? await db.space.findFirst({ where: { id, ...branchScope(admin) } }) : null;
    if (id && !before) return { error: "فضا پیدا نشد." };
    const branchId = before?.branchId ?? (await resolveBranchId(admin, text(fd, "branchId")));
    if (!branchId) throw new FieldError("branchId", "شعبه را انتخاب کنید");

    const type = String(fd.get("type")) as SpaceType;
    if (!spaceTypes.includes(type)) throw new FieldError("type", "نوع فضا را انتخاب کنید");
    const hourly = tomanToRial(fd, "hourlyPrice");
    const data = {
      type,
      code: text(fd, "code", { required: "کد فضا را وارد کنید", max: 40 })!,
      name: text(fd, "name", { max: 80 }),
      capacity: int(fd, "capacity", { min: 1, max: 200, fallback: 1 }),
      basePrice: tomanToRial(fd, "basePrice"),
      hourlyPrice: type === "MEETING_ROOM" && hourly > 0n ? hourly : null,
      amenities: (text(fd, "amenities", { max: 300 }) ?? "").split(/[,،]/).map((s) => s.trim()).filter(Boolean),
      active: before ? checkbox(fd, "active") : true,
      photoKey: before?.photoKey ?? null,
    };
    const photo = fd.get("photo");
    if (photo instanceof File && photo.size > 0) {
      if (photo.size > MAX_UPLOAD_BYTES) throw new FieldError("photo", "حجم عکس باید کمتر از ۵ مگابایت باشد");
      const bytes = Buffer.from(await photo.arrayBuffer());
      const t = detectType(bytes);
      if (!t || t.ext === "pdf") throw new FieldError("photo", "عکس باید JPG یا PNG باشد");
      if (data.photoKey) await deleteStoredFile(data.photoKey);
      data.photoKey = await saveFile("rooms", t.ext, bytes);
    }

    if (before) {
      const active = await db.contract.findMany({ where: { spaceId: before.id, status: "ACTIVE" }, select: { seats: true } });
      const used = active.reduce((s, c) => s + c.seats, 0);
      if (used > data.capacity) throw new FieldError("capacity", `${used.toLocaleString("fa-IR")} صندلی این فضا در قرارداد فعال است`);
      if (active.length && !data.active) return { error: "این فضا قرارداد فعال دارد؛ اول قرارداد را ببندید." };
      if (active.length && data.type !== before.type) throw new FieldError("type", "نوع فضای دارای قرارداد فعال قابل تغییر نیست");
    }

    saved = await db.$transaction(async (tx) => {
      const s = before ? await tx.space.update({ where: { id: before.id }, data }) : await tx.space.create({ data: { ...data, branchId } });
      await audit(tx, { userId: admin.id, action: before ? "space.update" : "space.create", entity: "Space", entityId: s.id, before, after: s });
      return s.id;
    });
  } catch (e) {
    if (isUniqueError(e)) return { fieldErrors: { code: "این کد در این شعبه تکراری است" } };
    return toFormState(e);
  }
  if (!id) redirect(`/admin/spaces/${saved}`);
  return { ok: "ذخیره شد." };
}
