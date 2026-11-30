import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, editableRoles, requireAdmin } from "@/lib/auth";
import { formatJalali, formatMoney, fullName } from "@/lib/format";
import { Card, LinkButton, PageHeader, Table } from "@/components/ui";
import { ContractStatusBadge } from "@/app/admin/contracts/status";
import { MemberForm } from "../member-form";
import { documentKinds } from "../document-kinds";
import { DeleteDocumentButton, UploadForm } from "./documents-ui";
import { Ledger } from "../ledger";
import { decideRequestAction } from "../actions";
import { buttonCls } from "@/components/styles";

export default function MemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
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
        crumbs={[{ href: "/admin/members", label: "اعضا" }]}
        action={<LinkButton href={`/admin/contracts/new?userId=${member.id}`}>قرارداد جدید</LinkButton>}
      />
      {member.approvalPending && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-warning-bg/50">
          <span className="text-sm text-ink">مدیر برند درخواست اضافه شدن این عضو را داده است.</span>
          <span className="flex gap-2">
            <form action={decideRequestAction.bind(null, member.id, false)}>
              <button className={buttonCls("secondary", "sm")}>رد درخواست</button>
            </form>
            <form action={decideRequestAction.bind(null, member.id, true)}>
              <button className={buttonCls("primary", "sm")}>تأیید و فعال کردن</button>
            </form>
          </span>
        </Card>
      )}
      <Card>
        <MemberForm admin={admin} member={member} />
      </Card>
      <div className="mt-6">
        <Ledger userIds={[member.id]} />
      </div>
      <Card flush className="mt-6">
        <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">قراردادها</h2>
        <Table head={["فضا", "صورتحساب به نام", "شروع", "پایان", "ماهانه", "وضعیت"]} empty={contracts.length === 0}>
          {contracts.map((c) => (
            <tr key={c.id}>
              <td dir="ltr">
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
      <Card flush className="mt-6">
        <h2 className="px-5 pt-5 pb-4 text-base font-bold text-ink">مدارک</h2>
        <Table head={["نوع", "فایل", "حجم", "تاریخ", "آپلود توسط", ""]} empty={documents.length === 0}>
          {documents.map((d) => (
            <tr key={d.id}>
              <td>
                {documentKinds[d.kind]}
                {d.title && <span className="text-xs text-ink-3"> · {d.title}</span>}
              </td>
              <td>
                <a href={`/admin/documents/${d.id}`} target="_blank" rel="noopener" className="text-ink hover:underline">
                  مشاهده
                </a>
                <span className="mx-1 text-brand-300">·</span>
                <a href={`/admin/documents/${d.id}?download`} className="text-ink-2 hover:underline">
                  دانلود
                </a>
                <div className="max-w-56 truncate text-xs text-ink-3" dir="ltr">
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
        <div className="border-t border-line p-5">
          <UploadForm userId={member.id} />
        </div>
      </Card>
    </>
  );
}
