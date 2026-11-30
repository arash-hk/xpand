// Free-market USD rate behind one interface. RATE_PROVIDER selects the source:
//   mock  → a small random walk from the last stored rate (demo only, not market data)
//   http  → RATE_API_URL (and RATE_API_URL_2 as fallback) returning JSON with a numeric
//           field (RATE_API_FIELD, default "rate", dot paths allowed) in rial per USD,
//           or a plain-text number.
import { db } from "@/lib/db";

interface RateProvider {
  name: string;
  fetchRate(): Promise<bigint>; // rial per 1 USD
}

const mock: RateProvider = {
  name: "mock",
  async fetchRate() {
    const last = await db.rateHistory.findFirst({ where: { currency: "USD" }, orderBy: { fetchedAt: "desc" } });
    const base = Number(last?.rate ?? 1_000_000n);
    return BigInt(Math.round(base * (1 + (Math.random() - 0.48) * 0.006)));
  },
};

function httpProvider(url: string, label: string): RateProvider {
  return {
    name: label,
    async fetchRate() {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json, text/plain" } });
      if (!res.ok) throw new Error(`${label}: HTTP ${res.status}`);
      const text = (await res.text()).trim();
      let value: unknown = Number(text.replace(/[,٬\s]/g, ""));
      if (Number.isNaN(value)) {
        const json = JSON.parse(text);
        value = (process.env.RATE_API_FIELD ?? "rate").split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], json);
      }
      const n = Number(String(value).replace(/[,٬\s]/g, ""));
      if (!Number.isFinite(n) || n <= 0) throw new Error(`${label}: no rate in response`);
      return BigInt(Math.round(n));
    },
  };
}

function providers(): RateProvider[] {
  if ((process.env.RATE_PROVIDER ?? "mock") === "mock") return [mock];
  return [process.env.RATE_API_URL, process.env.RATE_API_URL_2].filter((u): u is string => !!u).map((u, i) => httpProvider(u, i ? "http-2" : "http-1"));
}

/** Fetches the current rate (trying the fallback source on failure) and stores it. */
export async function fetchAndStoreRate(): Promise<{ rate: bigint; source: string } | { error: string }> {
  const errors: string[] = [];
  for (const p of providers()) {
    try {
      const rate = await p.fetchRate();
      await db.rateHistory.create({ data: { currency: "USD", rate, source: p.name } });
      return { rate, source: p.name };
    } catch (e) {
      errors.push(String(e));
    }
  }
  return { error: errors.join(" | ") || "no rate provider configured" };
}

/** Rate closest to a moment: the last one at or before it, else the first one after it. */
export async function rateAt(at: Date): Promise<{ rate: bigint; source: string } | null> {
  const before = await db.rateHistory.findFirst({ where: { currency: "USD", fetchedAt: { lte: at } }, orderBy: { fetchedAt: "desc" } });
  if (before) return { rate: before.rate, source: before.source };
  const after = await db.rateHistory.findFirst({ where: { currency: "USD", fetchedAt: { gt: at } }, orderBy: { fetchedAt: "asc" } });
  return after ? { rate: after.rate, source: after.source } : null;
}

/** USD value of a rial amount at a rate, rounded to cents (as a decimal string for Prisma). */
export function toUsd(rial: bigint, rate: bigint): string {
  if (rate <= 0n) return "0.00";
  const cents = (rial * 100n + rate / 2n) / rate;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}
