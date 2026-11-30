// Payment receipt image/PDF: branch admins, or the member who paid.
import { db } from "@/lib/db";
import { ADMIN_ROLES, branchScope, getCurrentUser } from "@/lib/auth";
import { readStoredFile } from "@/lib/storage";

const mime = (key: string) => (key.endsWith(".pdf") ? "application/pdf" : key.endsWith(".png") ? "image/png" : "image/jpeg");

export async function GET(_req: Request, ctx: RouteContext<"/receipts/[id]">) {
  const me = await getCurrentUser();
  if (!me) return new Response("Forbidden", { status: 403 });
  const { id } = await ctx.params;
  const p = await db.payment.findUnique({ where: { id }, select: { receiptUrl: true, userId: true, branchId: true } });
  const scope = branchScope(me);
  const allowed = p && (p.userId === me.id || (ADMIN_ROLES.includes(me.role) && (!scope.branchId || scope.branchId === p.branchId)));
  if (!p?.receiptUrl || !allowed) return new Response("Not found", { status: 404 });
  const data = await readStoredFile(p.receiptUrl).catch(() => null);
  if (!data) return new Response("File missing", { status: 410 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": mime(p.receiptUrl), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
