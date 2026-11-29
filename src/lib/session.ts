// Signed session cookie: base64url(JSON payload) + "." + HMAC-SHA256 with AUTH_SECRET.
// Only the user id and expiry live in the cookie; role and branch are read from the DB on each request.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";

const COOKIE = "xp_session";
const MAX_AGE_DAYS = 30;

type Payload = { uid: string; exp: number };

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32 || s.startsWith("change-me")) {
    throw new Error("AUTH_SECRET in .env must be a long random string");
  }
  return s;
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function encodeSession(uid: string, now = Date.now()): string {
  const payload: Payload = { uid, exp: now + MAX_AGE_DAYS * 86_400_000 };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function decodeSession(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [data, mac] = token.split(".");
  if (!data || !mac) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, "base64url").toString()) as Payload;
    return typeof p.uid === "string" && p.exp > now ? p.uid : null;
  } catch {
    return null;
  }
}

export async function createSession(uid: string) {
  (await cookies()).set(COOKIE, encodeSession(uid), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_DAYS * 86_400,
  });
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE);
}

export async function getSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  await connection(); // the expiry check reads the clock, so this must run at request time
  return decodeSession(token);
}

export const SESSION_COOKIE = COOKIE;
