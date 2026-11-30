"use client";
import { useActionState, useEffect, useRef } from "react";
import { btnCls, btnGhostCls, inputCls } from "@/components/styles";
import { useHydrated } from "@/components/use-hydrated";
import { deleteDocument, uploadDocument, type UploadState } from "../documents";
import { documentKinds } from "../document-kinds";

export function UploadForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<UploadState, FormData>(uploadDocument.bind(null, userId), undefined);
  const form = useRef<HTMLFormElement>(null);
  const ready = useHydrated();
  useEffect(() => {
    if (state?.ok) form.current?.reset(); // clear the picked file after a successful upload
  }, [state?.ok, state?.at]);

  return (
    <form ref={form} action={action} className="grid gap-3 sm:grid-cols-[180px_1fr_1fr_auto] sm:items-end">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-2">نوع مدرک</span>
        <select name="kind" className={inputCls} defaultValue="NATIONAL_ID">
          {Object.entries(documentKinds).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-2">عنوان (اختیاری)</span>
        <input name="title" className={inputCls} placeholder="مثلاً روی کارت" />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-2">فایل</span>
        <input name="file" type="file" accept="application/pdf,image/jpeg,image/png" className={`${inputCls} file:ml-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-ink`} />
      </label>
      <button className={btnCls} disabled={pending || !ready}>
        {pending ? "در حال آپلود…" : "آپلود"}
      </button>
      <p className="text-xs text-ink-3 sm:col-span-4">PDF، JPG یا PNG، حداکثر ۵ مگابایت. فقط ادمین‌های همین شعبه می‌توانند مدارک را ببینند.</p>
      {state?.error && <p className="rounded-xl bg-danger-bg p-3 text-sm text-danger sm:col-span-4">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-success-bg p-3 text-sm text-success sm:col-span-4">{state.ok}</p>}
    </form>
  );
}

export function DeleteDocumentButton({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={deleteDocument.bind(null, id)}
      onSubmit={(e) => {
        if (!window.confirm(`«${name}» حذف شود؟ این کار برگشت‌پذیر نیست.`)) e.preventDefault();
      }}
    >
      <button className={`${btnGhostCls} px-3 py-1 text-xs text-danger`}>حذف</button>
    </form>
  );
}
