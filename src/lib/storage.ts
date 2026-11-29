// File storage behind one small interface. Today: local disk under STORAGE_DIR (never /public).
// Later an object store (S3-compatible) can replace `local` without touching callers.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// turbopackIgnore: the storage folder is runtime data, not something the build should trace.
const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_DIR ?? "storage");

/** Resolves a storage key to a path, refusing anything that escapes the storage root. */
function resolveKey(key: string): string {
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key");
  return full;
}

export async function saveFile(folder: string, ext: string, data: Buffer): Promise<string> {
  const key = path.posix.join(folder, `${randomUUID()}.${ext}`);
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data, { flag: "wx" });
  return key;
}

export const readStoredFile = (key: string) => readFile(resolveKey(key));
export const deleteStoredFile = (key: string) => rm(resolveKey(key), { force: true });

/** Allowed upload types, recognised by their first bytes rather than the browser's claim. */
const signatures: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
];

export function detectType(data: Buffer): { mime: string; ext: string } | null {
  const hit = signatures.find((s) => s.test(data));
  return hit ? { mime: hit.mime, ext: hit.ext } : null;
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
