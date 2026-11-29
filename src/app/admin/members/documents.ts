"use server";
import { revalidatePath } from "next/cache";
import type { DocumentKind } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { branchScope, editableRoles, requireAdmin } from "@/lib/auth";
import { text } from "@/lib/forms";
import { deleteStoredFile, detectType, MAX_UPLOAD_BYTES, saveFile } from "@/lib/storage";
import { documentKinds } from "./document-kinds";

export type UploadState = { error?: string; ok?: string; at?: number } | undefined;

async function findMember(userId: string) {
  const admin = await requireAdmin();
  const member = await db.user.findFirst({ where: { id: userId, ...branchScope(admin), role: { in: editableRoles(admin.role) } }, select: { id: true } });
  return { admin, member };
}

export async function uploadDocument(userId: string, _prev: UploadState, fd: FormData): Promise<UploadState> {
  const { admin, member } = await findMember(userId);
  if (!member) return { error: "عضو پیدا نشد." };

  const kind = String(fd.get("kind")) as DocumentKind;
  if (!(kind in documentKinds)) return { error: "نوع مدرک را انتخاب کنید." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "فایل را انتخاب کنید." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "حجم فایل باید کمتر از ۵ مگابایت باشد." };

  const data = Buffer.from(await file.arrayBuffer());
  const type = detectType(data);
  if (!type) return { error: "فقط PDF، JPG یا PNG قابل آپلود است." };

  let title: string | null;
  try {
    title = text(fd, "title", { max: 100 });
  } catch {
    return { error: "عنوان خیلی طولانی است." };
  }
  const key = await saveFile(`members/${member.id}`, type.ext, data);
  try {
    await db.$transaction(async (tx) => {
      const doc = await tx.memberDocument.create({
        data: { userId: member.id, kind, title, fileName: file.name.slice(0, 200) || `document.${type.ext}`, mimeType: type.mime, size: data.length, storageKey: key, uploadedById: admin.id },
      });
      await audit(tx, { userId: admin.id, action: "document.upload", entity: "MemberDocument", entityId: doc.id, after: { kind, fileName: doc.fileName, userId: member.id } });
    });
  } catch (e) {
    await deleteStoredFile(key); // no orphan files when the DB write fails
    throw e;
  }
  revalidatePath(`/admin/members/${member.id}`);
  return { ok: "مدرک آپلود شد.", at: Date.now() };
}

export async function deleteDocument(documentId: string) {
  const admin = await requireAdmin();
  const doc = await db.memberDocument.findUnique({ where: { id: documentId }, include: { user: { select: { id: true, branchId: true } } } });
  if (!doc) return;
  const scope = branchScope(admin);
  if (scope.branchId && doc.user.branchId !== scope.branchId) return;
  await db.$transaction(async (tx) => {
    await tx.memberDocument.delete({ where: { id: doc.id } });
    await audit(tx, { userId: admin.id, action: "document.delete", entity: "MemberDocument", entityId: doc.id, before: { kind: doc.kind, fileName: doc.fileName, userId: doc.userId } });
  });
  await deleteStoredFile(doc.storageKey);
  revalidatePath(`/admin/members/${doc.userId}`);
}
