import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { branchScope, requireAdmin } from "@/lib/auth";
import { fullName } from "@/lib/format";
import { Card, PageHeader } from "@/components/ui";
import { ContractForm } from "../contract-form";
import { ContractStatusBadge } from "../status";

export default function ContractPage(props: PageProps<"/admin/contracts/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Contract params={props.params} />
    </Suspense>
  );
}

async function Contract({ params }: { params: PageProps<"/admin/contracts/[id]">["params"] }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const contract = await db.contract.findFirst({ where: { id, ...branchScope(admin) }, include: { space: true, user: true, company: true } });
  if (!contract) notFound();

  return (
    <>
      <PageHeader
        title={`قرارداد ${contract.space.code}`}
        crumbs={[{ href: "/admin/contracts", label: "قراردادها" }]}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/members/${contract.userId}`} className="hover:underline">{fullName(contract.user)}</Link>
            {contract.company && (
              <>
                <span>·</span>
                <Link href={`/admin/companies/${contract.company.id}`} className="hover:underline">{contract.company.brandName}</Link>
              </>
            )}
            <ContractStatusBadge status={contract.status} endDate={contract.endDate} />
          </span>
        }
      />
      <Card>
        <ContractForm admin={admin} contract={contract} />
      </Card>
    </>
  );
}
