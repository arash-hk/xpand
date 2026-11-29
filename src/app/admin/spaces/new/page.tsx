import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { SpaceForm } from "../space-form";

export default function NewSpacePage() {
  return (
    <>
      <PageHeader title="فضای جدید" crumbs={[{ href: "/admin/spaces", label: "فضاها" }]} />
      <Card>
        <Suspense fallback={<FormSkeleton bare />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  return <SpaceForm admin={await requireAdmin()} />;
}
