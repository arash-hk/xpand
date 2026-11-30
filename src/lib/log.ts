// One JSON line per event on stdout, so it shows in `docker logs` / Dokploy Logs in production too.
// Never pass secrets (login codes, tokens) or full mobile numbers.

export function logEvent(event: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));
}

/** 09121234567 → 0912***4567 */
export const maskMobile = (m: string) => (m.length >= 8 ? `${m.slice(0, 4)}***${m.slice(-4)}` : "***");
