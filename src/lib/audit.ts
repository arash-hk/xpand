import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type Tx = Prisma.TransactionClient | typeof db;

/** JSON-safe copy: BigInt becomes a string, Date an ISO string. */
function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v == null) return undefined;
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));
}

export async function audit(
  tx: Tx,
  entry: { userId: string | null; action: string; entity: string; entityId: string; before?: unknown; after?: unknown; reason?: string },
) {
  await tx.auditLog.create({
    data: { ...entry, before: toJson(entry.before), after: toJson(entry.after) },
  });
}
