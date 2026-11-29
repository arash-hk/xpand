import type { DocumentKind } from "@prisma/client";

export const documentKinds: Record<DocumentKind, string> = {
  NATIONAL_ID: "کارت ملی",
  BIRTH_CERTIFICATE: "شناسنامه",
  SIGNED_CONTRACT: "قرارداد امضاشده",
  COMPANY_PAPERS: "مدارک شرکت",
  OTHER: "سایر",
};
