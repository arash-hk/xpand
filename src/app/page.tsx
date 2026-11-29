import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { Loading } from "@/components/ui";

// Entry point: send each person to their own panel.
export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <Route />
    </Suspense>
  );
}

async function Route() {
  const user = await getCurrentUser();
  redirect(user ? homeFor(user.role) : "/login");
  return null;
}
