"use client";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { buttonCls } from "@/components/styles";

function Btn() {
  const { pending } = useFormStatus();
  return (
    <button className={buttonCls("ghost", "sm")} disabled={pending}>
      {pending && <LoaderCircle className="animate-spin" />} لغو
    </button>
  );
}

export function CancelButton({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action} onSubmit={(e) => !window.confirm("این رزرو لغو شود؟") && e.preventDefault()}>
      <Btn />
    </form>
  );
}
