import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { Card, Loading, PageHeader } from "@/components/ui";
import { SpaceForm } from "../space-form";

export default function NewSpacePage() {
  return (
    <>
      <PageHeader title="فضای جدید" />
      <Card>
        <Suspense fallback={<Loading />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  return <SpaceForm admin={await requireAdmin()} />;
}
