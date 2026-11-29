"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { setViewBranch } from "@/app/login/actions";
import { buttonCls } from "@/components/styles";
import { setAdminActive } from "../actions";

/** Switch the sidebar to this branch and open its dashboard. */
export function OpenBranchButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setViewBranch(id);
          router.push("/admin");
          router.refresh();
        })
      }
      className={buttonCls("primary")}
    >
      {pending ? <LoaderCircle className="animate-spin" /> : <ArrowLeft />}
      ورود به پنل این شعبه
    </button>
  );
}

export function AdminToggle({ id, active, name }: { id: string; active: boolean; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (active && !window.confirm(`دسترسی «${name}» قطع شود؟ دیگر نمی‌تواند وارد شود.`)) return;
        start(() => setAdminActive(id, !active));
      }}
      className={buttonCls(active ? "danger" : "secondary", "sm")}
    >
      {pending && <LoaderCircle className="animate-spin" />}
      {active ? "قطع دسترسی" : "فعال کردن"}
    </button>
  );
}
