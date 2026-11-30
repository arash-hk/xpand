"use client";
import { Download } from "lucide-react";
import { buttonCls } from "@/components/styles";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonCls("primary")}>
      <Download /> Download PDF
    </button>
  );
}
