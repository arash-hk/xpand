// Serves a member document to admins of the member's branch only. Files never sit under /public.
import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ADMIN_ROLES, branchScope, getCurrentUser } from "@/lib/auth";
import { readStoredFile } from "@/lib/storage";

export async function GET(request: NextRequest, ctx: RouteContext<"/admin/documents/[id]">) {
  const user = await getCurrentUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) return new Response("Forbidden", { status: 403 });
  const { id } = await ctx.params;
  const doc = await db.memberDocument.findUnique({ where: { id }, include: { user: { select: { branchId: true } } } });
  const scope = branchScope(user);
  if (!doc || (scope.branchId && doc.user.branchId !== scope.branchId)) return new Response("Not found", { status: 404 });

  let data: Buffer;
  try {
    data = await readStoredFile(doc.storageKey);
  } catch {
    return new Response("File missing", { status: 410 });
  }
  const download = request.nextUrl.searchParams.has("download");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
