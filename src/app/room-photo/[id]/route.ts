// Public photo of a meeting room (shown on the member and guest booking pages).
import { db } from "@/lib/db";
import { readStoredFile } from "@/lib/storage";

export async function GET(_req: Request, ctx: RouteContext<"/room-photo/[id]">) {
  const { id } = await ctx.params;
  const room = await db.space.findFirst({ where: { id, type: "MEETING_ROOM", active: true }, select: { photoKey: true } });
  const data = room?.photoKey ? await readStoredFile(room.photoKey).catch(() => null) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": room!.photoKey!.endsWith(".png") ? "image/png" : "image/jpeg", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
