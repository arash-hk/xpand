// SMS behind one interface. "mock" stores the message in SmsLog (status SENT) and prints it in dev.
// A real provider only needs a new SmsProvider implementation selected by SMS_PROVIDER.
import type { SmsKind } from "@prisma/client";
import { db } from "@/lib/db";

export type SmsMessage = { kind: SmsKind; to: string; body: string; invoiceId?: string; tag?: string };

interface SmsProvider {
  name: string;
  send(msg: SmsMessage): Promise<{ ref?: string }>;
}

const mockProvider: SmsProvider = {
  name: "mock",
  async send(msg) {
    if (process.env.NODE_ENV !== "production") console.log(`[sms:mock] ${msg.to}: ${msg.body}`);
    return {};
  },
};

function provider(): SmsProvider {
  const name = process.env.SMS_PROVIDER ?? "mock";
  if (name === "mock") return mockProvider;
  throw new Error(`SMS provider "${name}" is not implemented yet`);
}

export async function sendSms(msg: SmsMessage) {
  const p = provider();
  try {
    const { ref } = await p.send(msg);
    await db.smsLog.create({ data: { ...msg, status: "SENT", provider: p.name, providerRef: ref } });
  } catch (e) {
    await db.smsLog.create({ data: { ...msg, status: "FAILED", provider: p.name, error: String(e) } });
    throw e;
  }
}
