"use server";
import { redirect } from "next/navigation";
import type { ContractStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, requireAdmin } from "@/lib/auth";
import { FieldError, int, jalaliDate, text, toFormState, tomanToRial, type FormState } from "@/lib/forms";
import { peakSeats, seatLimit } from "@/lib/occupancy";
import { contractableTypes } from "@/app/admin/spaces/labels";

const statuses: ContractStatus[] = ["ACTIVE", "ENDED", "CANCELLED"];

export async function saveContract(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const scope = branchScope(admin);
  let saved: string;
  try {
    const before = id ? await db.contract.findFirst({ where: { id, ...scope } }) : null;
    if (id && !before) return { error: "قرارداد پیدا نشد." };

    const spaceId = before?.spaceId ?? text(fd, "spaceId", { required: "فضا را انتخاب کنید" })!;
    const space = await db.space.findFirst({ where: { id: spaceId, ...scope } });
    if (!space || !contractableTypes.includes(space.type)) throw new FieldError("spaceId", "این فضا برای قرارداد ماهانه نیست");
    if (!before && !space.active) throw new FieldError("spaceId", "این فضا غیرفعال است");

    const userId = text(fd, "userId", { required: "عضوی که صورتحساب به نامش صادر می‌شود را انتخاب کنید" })!;
    const user = await db.user.findFirst({ where: { id: userId, branchId: space.branchId, role: { in: ["MEMBER", "COMPANY_ADMIN"] } } });
    if (!user) throw new FieldError("userId", "عضو در این شعبه پیدا نشد");
    const companyId = text(fd, "companyId");
    if (companyId && companyId !== user.companyId) throw new FieldError("companyId", "عضو انتخاب‌شده عضو این برند نیست");

    const startDate = jalaliDate(fd, "startDate", { required: true })!;
    let endDate = jalaliDate(fd, "endDate");
    if (endDate && endDate < startDate) throw new FieldError("endDate", "پایان باید بعد از شروع باشد");

    const status = (before ? String(fd.get("status")) : "ACTIVE") as ContractStatus;
    if (!statuses.includes(status)) throw new FieldError("status", "وضعیت نامعتبر است");
    if (status === "ENDED" && !endDate) endDate = new Date(new Date().setUTCHours(0, 0, 0, 0));

    const seats = int(fd, "seats", { min: 1, max: 200, fallback: 1 });
    const monthly = tomanToRial(fd, "monthlyPrice");
    const data = {
      spaceId,
      userId,
      companyId,
      startDate,
      endDate,
      seats,
      status,
      monthlyPrice: monthly > 0n ? monthly : space.basePrice,
      deposit: tomanToRial(fd, "deposit"),
      notes: text(fd, "notes", { max: 1000 }),
    };
    if (data.monthlyPrice <= 0n) throw new FieldError("monthlyPrice", "مبلغ ماهانه را وارد کنید");

    saved = await db.$transaction(async (tx) => {
      // Lock the space row so two admins cannot fill the same seats at once.
      await tx.$queryRaw`SELECT id FROM "Space" WHERE id = ${spaceId} FOR UPDATE`;
      const limit = seatLimit(space.type, space.capacity);
      if (status === "ACTIVE" && limit != null) {
        const others = await tx.contract.findMany({
          where: { spaceId, status: "ACTIVE", ...(before ? { id: { not: before.id } } : {}) },
          select: { startDate: true, endDate: true, seats: true },
        });
        const peak = peakSeats(others.map((o) => ({ start: o.startDate, end: o.endDate, seats: o.seats })), { start: startDate, end: endDate });
        if (peak + seats > limit) {
          const free = Math.max(0, limit - peak);
          throw new FieldError("seats", free ? `در این بازه فقط ${free.toLocaleString("fa-IR")} صندلی خالی است` : "این فضا در این بازه پر است");
        }
      }
      const c = before
        ? await tx.contract.update({ where: { id: before.id }, data })
        : await tx.contract.create({ data: { ...data, branchId: space.branchId } });
      const action = !before ? "contract.create" : before.status !== status ? `contract.${status.toLowerCase()}` : "contract.update";
      await audit(tx, { userId: admin.id, action, entity: "Contract", entityId: c.id, before, after: c });
      return c.id;
    });
  } catch (e) {
    return toFormState(e);
  }
  if (!id) redirect(`/admin/contracts/${saved}`);
  return { ok: "ذخیره شد." };
}
