import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, editableRoles, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Card, LinkButton, Loading, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { MemberForm } from "../member-form";
import { documentKinds } from "../document-kinds";
import { DeleteDocumentButton, UploadForm } from "./documents-ui";

export default function MemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Member params={props.params} />
    </Suspense>
  );
}

async function Member({ params }: { params: PageProps<"/admin/members/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const member = await db.user.findFirst({ where: { id, ...branchScope(admin), role: { in: editableRoles(admin.role) } } });
  if (!member) notFound();
  const contracts = await db.contract.findMany({
    where: { OR: [{ userId: id }, ...(member.companyId ? [{ companyId: member.companyId }] : [])] },
    include: { space: true, user: true },
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
  });
  const documents = await db.memberDocument.findMany({ where: { userId: id }, include: { uploadedBy: true }, orderBy: { createdAt: "desc" } });

  return (
    <>
      <PageHeader
        title={fullName(member)}
        sub={<Link href="/admin/members" className="hover:underline">← اعضا</Link>}
        action={<LinkButton href={`/admin/contracts/new?userId=${member.id}`}>قرارداد جدید</LinkButton>}
      />
      <Card>
        <MemberForm admin={admin} member={member} />
      </Card>
      <Card className="mt-6">
        <h2 className="mb-3 font-semibold text-brand-700">قراردادها</h2>
        <Table head={["فضا", "صورتحساب به نام", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={contracts.length === 0}>
          {contracts.map((c) => (
            <tr key={c.id} className="border-t border-brand-50">
              <td className="py-2" dir="ltr">
                <Link href={`/admin/contracts/${c.id}`} className="hover:underline">
                  {c.space.code}
                </Link>
              </td>
              <td>{fullName(c.user)}</td>
              <td>{formatJalali(c.startDate)}</td>
              <td>{c.endDate ? formatJalali(c.endDate) : "نامحدود"}</td>
              <td>{formatMoney(c.monthlyPrice)}</td>
              <td>
                <ContractStatusBadge status={c.status} endDate={c.endDate} />
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card className="mt-6">
        <h2 className="mb-3 font-semibold text-brand-700">مدارک</h2>
        <Table head={["نوع", "فایل", "حجم", "تاریخ", "آپلود توسط", ""]} empty={documents.length === 0}>
          {documents.map((d) => (
            <tr key={d.id} className="border-t border-brand-50">
              <td className="py-2">
                {documentKinds[d.kind]}
                {d.title && <span className="text-xs text-brand-400"> · {d.title}</span>}
              </td>
              <td>
                <a href={`/admin/documents/${d.id}`} target="_blank" rel="noopener" className="text-brand-700 hover:underline">
                  مشاهده
                </a>
                <span className="mx-1 text-brand-300">·</span>
                <a href={`/admin/documents/${d.id}?download`} className="text-brand-500 hover:underline">
                  دانلود
                </a>
                <div className="max-w-56 truncate text-xs text-brand-400" dir="ltr">
                  {d.fileName}
                </div>
              </td>
              <td className="text-xs">{(d.size / 1024 / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} مگابایت</td>
              <td>{formatJalali(d.createdAt)}</td>
              <td>{d.uploadedBy ? fullName(d.uploadedBy) : "—"}</td>
              <td>
                <DeleteDocumentButton id={d.id} name={d.title ?? documentKinds[d.kind]} />
              </td>
            </tr>
          ))}
        </Table>
        <div className="mt-4 border-t border-brand-50 pt-4">
          <UploadForm userId={member.id} />
        </div>
      </Card>
    </>
  );
}
