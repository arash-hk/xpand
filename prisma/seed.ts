/* Demo data: XPand Tehran (~100 members, 50 desks, 20 offices, 2 meeting rooms) and a small Vanak branch,
 * three months of invoice history (~30% paid late), next month's drafts waiting for approval.
 * All people, phone numbers and amounts are fake. Run: npm run db:seed
 */
import { PrismaClient, Prisma, ItemCategory, PaymentMethod, SmsKind } from "@prisma/client";
import { computeLateFee, computeTotals, invoiceNumber, lateFeeBase, type LateFeeRules } from "../src/lib/billing";
import { addJalaliMonths, jalaliMonthOf, jalaliMonthRange, toJalaliInput } from "../src/lib/jalali";
import { jalaliYear } from "../src/lib/format";

const db = new PrismaClient();

// ── deterministic random ──
let seed = 1405;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

const DAY = 86_400_000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const monthStart = (y: number, m: number) => new Date(Date.UTC(y, m, 1, 6, 0)); // 09:30 Tehran

const firstNames = ["علی", "مریم", "رضا", "سارا", "محمد", "نگار", "امیر", "زهرا", "حسین", "الهام", "مهدی", "نازنین", "پویا", "شیما", "کیان", "آیدا", "بهنام", "ترانه", "سینا", "مهسا", "آرش", "یاسمن", "فرهاد", "لیلا", "نیما", "پریسا", "کاوه", "هستی", "بردیا", "رها"];
const lastNames = ["محمدی", "حسینی", "احمدی", "رضایی", "کریمی", "موسوی", "جعفری", "صادقی", "رحیمی", "نوری", "کاظمی", "اکبری", "طاهری", "شریفی", "قاسمی", "باقری", "مرادی", "یزدانی", "فراهانی", "تهرانی", "نجفی", "سلطانی", "عباسی", "زمانی", "امینی"];
const vanakBrands = ["نوین‌پی", "هوشمند تک", "آسمان ابری", "پلتفرم سبز", "کارگاه ایده", "مدرسه کد"];
const brands = ["داده‌پرداز نوین", "استودیو پیکسل", "رایان‌کد", "سفرینو", "بازارگاه", "مهرگان تک", "آوا مدیا", "فین‌یار", "کوشا لجستیک", "نوآوران سلامت", "تیک‌تاک آموزش", "آرین وب", "سیمرغ دیزاین", "پارس هوش", "ونداد", "کارنو", "دیجی‌لند", "رادین سافت", "اکسیر مارکتینگ", "ابرنگار"];

let mobileSeq = 100;
const nextMobile = () => `0912${String(10000000 + mobileSeq++).slice(1)}`; // 0912 + 7 digits = 11


type BranchConfig = {
  code: string; name: string; nameEn: string; address: string; phone: string;
  adminMobile: string; adminLastName: string;
  desks: number; dedicated: number; offices: number[]; brands: string[]; rooms: number;
};

async function seedBranch(cfg: BranchConfig, now: Date, rateAt: (d: Date) => bigint) {
  // ── branch ──
  const branch = await db.branch.create({
    data: {
      code: cfg.code,
      name: cfg.name,
      nameEn: cfg.nameEn,
      address: cfg.address,
      phone: cfg.phone,
      issuerName: "TAMIN VA TOSEH MASKAN SAKHTAR FARDA",
      bankName: "بانک اقتصاد نوین",
      bankAccountNo: "—",
      iban: "—",
      taxPercent: 10,
      paymentTermDays: 7,
      // Demo only: enabled so the late-fee flow is visible. Production stays off
      // until the clause is added to members' contracts.
      lateFeeEnabled: true,
      lateFeeDailyBp: 100,
      lateFeeGraceDays: 0,
      lateFeeCapPercent: null,
      invoiceNotice: "با معرفی هر عضو جدید، یک ماه عضویت رایگان بگیرید.",
      invoiceNoticeEn: "Refer a new member and get one month of membership free, or 10% commission on their first year.",
      meetingRoomHourly: 9_000_000n,
    },
  });
  const rules: LateFeeRules = { enabled: true, dailyBp: 100, graceDays: 0, capPercent: null };

  // ── staff ──
  const admin = await db.user.create({
    data: { role: "BRANCH_ADMIN", branchId: branch.id, firstName: "ادمین", lastName: cfg.adminLastName, mobile: cfg.adminMobile },
  });

  // ── spaces ──
  const desks = [];
  for (let i = 1; i <= cfg.desks; i++) {
    const dedicated = i <= cfg.dedicated;
    desks.push(
      await db.space.create({
        data: {
          branchId: branch.id,
          type: dedicated ? "DEDICATED_DESK" : "HOT_DESK",
          code: `Desk ${String(i).padStart(2, "0")}`,
          basePrice: dedicated ? 150_000_000n : 110_000_000n,
        },
      }),
    );
  }
  // 20 offices, 50 seats in total
  const capacities = cfg.offices;
  const offices = [];
  for (let i = 0; i < capacities.length; i++) {
    offices.push(
      await db.space.create({
        data: {
          branchId: branch.id,
          type: "PRIVATE_OFFICE",
          code: `Unit ${String(i + 1).padStart(2, "0")}`,
          capacity: capacities[i],
          basePrice: BigInt(capacities[i]) * 140_000_000n,
        },
      }),
    );
  }
  const rooms = [
    await db.space.create({
      data: { branchId: branch.id, type: "MEETING_ROOM", code: "Meeting 1", name: "اتاق جلسات بزرگ", capacity: 10, amenities: ["projector", "whiteboard", "tv"] },
    }),
  ];
  if (cfg.rooms > 1) {
    rooms.push(await db.space.create({ data: { branchId: branch.id, type: "MEETING_ROOM", code: "Meeting 2", name: "اتاق جلسات کوچک", capacity: 4, amenities: ["tv"] } }));
  }

  // ── catalog ──
  const catalog = [
    { category: ItemCategory.FOOD_DRINK, title: "نوشیدنی یخچال", titleEn: "Fridge drink", price: 600_000n },
    { category: ItemCategory.FOOD_DRINK, title: "اسنک", titleEn: "Snack", price: 450_000n },
    { category: ItemCategory.FOOD_DRINK, title: "قهوه اسپرسو", titleEn: "Espresso", price: 900_000n },
    { category: ItemCategory.PRINT, title: "پرینت (هر برگ)", titleEn: "Print (per page)", price: 50_000n },
  ];
  await db.catalogItem.createMany({ data: catalog.map((c) => ({ ...c, branchId: branch.id })) });

  // ── members & contracts ──
  type Billed = { userId: string; mobile: string; contractId: string; monthly: bigint; spaceCode: string; title: string; titleEn: string; profile: "ontime" | "late" | "chronic" };
  const billed: Billed[] = [];
  const profile = (): Billed["profile"] => {
    const r = rand();
    return r < 0.6 ? "ontime" : r < 0.88 ? "late" : "chronic";
  };
  const contractStart = addDays(monthStart(now.getUTCFullYear(), now.getUTCMonth() - 6), between(0, 10));

  for (const desk of desks) {
    const u = await db.user.create({
      data: { role: "MEMBER", branchId: branch.id, firstName: pick(firstNames), lastName: pick(lastNames), mobile: nextMobile(), nationalId: String(between(1000000000, 9999999999)) },
    });
    const c = await db.contract.create({
      data: { branchId: branch.id, spaceId: desk.id, userId: u.id, startDate: contractStart, monthlyPrice: desk.basePrice },
    });
    const dedicated = desk.type === "DEDICATED_DESK";
    billed.push({
      userId: u.id, mobile: u.mobile, contractId: c.id, monthly: desk.basePrice, spaceCode: desk.code, profile: profile(),
      title: dedicated ? "میز اختصاصی تمام‌وقت" : "میز اشتراکی تمام‌وقت",
      titleEn: dedicated ? "Coworking Dedicated Desk Full Time" : "Coworking Hot Desk Full Time",
    });
  }

  for (let i = 0; i < offices.length; i++) {
    const office = offices[i];
    const company = await db.company.create({ data: { branchId: branch.id, brandName: cfg.brands[i], legalName: `شرکت ${cfg.brands[i]}` } });
    const members = [];
    for (let s = 0; s < office.capacity; s++) {
      members.push(
        await db.user.create({
          data: {
            role: s === 0 ? "COMPANY_ADMIN" : "MEMBER", branchId: branch.id, companyId: company.id,
            firstName: pick(firstNames), lastName: pick(lastNames), mobile: nextMobile(),
          },
        }),
      );
    }
    await db.company.update({ where: { id: company.id }, data: { managerId: members[0].id } });
    const c = await db.contract.create({
      data: { branchId: branch.id, spaceId: office.id, userId: members[0].id, companyId: company.id, startDate: contractStart, monthlyPrice: office.basePrice, seats: office.capacity },
    });
    billed.push({
      userId: members[0].id, mobile: members[0].mobile, contractId: c.id, monthly: office.basePrice, spaceCode: office.code, profile: profile(),
      title: `اتاق خصوصی ${office.capacity} نفره`, titleEn: `Private Office (${office.capacity} seats)`,
    });
  }

  // ── invoices: two issued Jalali months + this month's drafts waiting for approval ──
  // Rule (2026-11-29): drafts are made on the 1st of each Jalali month for that same month.
  let seq = 1;
  const [cy, cm] = jalaliMonthOf(now);
  const periods = [-2, -1, 0];

  for (const n of periods) {
    const [jy, jm] = addJalaliMonths(cy, cm, n);
    const { start: pStart, end: pEnd } = jalaliMonthRange(jy, jm);
    const issue = new Date(pStart.getTime() + 6 * 3_600_000); // the 1st, 09:30 Tehran
    const due = addDays(issue, branch.paymentTermDays);
    const isDraft = n === 0; // this month: drafted, not approved yet (the approval queue in the demo)

    for (const b of billed) {
      const items: Prisma.InvoiceItemCreateWithoutInvoiceInput[] = [
        {
          category: "RENT", title: b.title, titleEn: b.titleEn, date: issue, quantity: 1,
          unitPrice: b.monthly, amount: b.monthly, taxable: true, contract: { connect: { id: b.contractId } },
          description: `${b.spaceCode} · ${toJalaliInput(pStart)} تا ${toJalaliInput(pEnd)}`,
        },
      ];
      // extras from the previous month (fridge, prints)
      if (rand() < 0.35) {
        const c = pick(catalog);
        const q = between(1, 8);
        items.push({ category: c.category, title: c.title, titleEn: c.titleEn, date: addDays(issue, -between(2, 20)), quantity: q, unitPrice: c.price, amount: c.price * BigInt(q) });
      }
      const bookingHours = rand() < 0.25 ? between(1, 3) : 0;
      if (bookingHours) {
        items.push({
          category: "MEETING_ROOM", title: "اتاق جلسات", titleEn: "Meeting room", date: addDays(issue, -between(3, 25)),
          quantity: bookingHours, unitPrice: branch.meetingRoomHourly, amount: branch.meetingRoomHourly * BigInt(bookingHours),
        });
      }

      const base = computeTotals(items.map((i) => ({ amount: i.amount as bigint, taxable: i.taxable ?? true, category: i.category })), branch.taxPercent);
      const feeBase = lateFeeBase({ subtotal: base.subtotal, taxAmount: base.taxAmount, paidAmount: 0n }); // tax excluded

      // when does this member pay?
      let paidAt: Date | null = null;
      if (!isDraft) {
        if (b.profile === "ontime") paidAt = addDays(issue, between(0, 6));
        else if (b.profile === "late") paidAt = rand() < 0.4 ? addDays(issue, between(2, 6)) : addDays(due, between(2, 18));
        else paidAt = n === -1 ? null : addDays(due, between(5, 25)); // chronic: last issued month still unpaid
        if (paidAt && paidAt > now) paidAt = null; // not paid yet
      }

      let lateFee = 0n;
      if (!isDraft) {
        const asOf = paidAt ?? now;
        lateFee = computeLateFee({ base: feeBase, dueDate: due, asOf, rules }).fee;
        if (lateFee > 0n) {
          const days = computeLateFee({ base: feeBase, dueDate: due, asOf, rules }).days;
          items.push({
            category: "LATE_FEE", title: `جریمه دیرکرد (${days} روز)`, titleEn: `Late fee (${days} days)`,
            date: asOf, quantity: 1, unitPrice: lateFee, amount: lateFee, taxable: false,
          });
        }
      }
      const totals = computeTotals(items.map((i) => ({ amount: i.amount as bigint, taxable: i.taxable ?? true, category: i.category })), branch.taxPercent);

      const status = isDraft ? "DRAFT" : paidAt ? "PAID" : now > due ? "OVERDUE" : "SENT";
      const inv = await db.invoice.create({
        data: {
          branchId: branch.id,
          number: isDraft ? `DRAFT-${cfg.code}-${seq++}` : invoiceNumber(branch.code, jalaliYear(issue), seq++),
          userId: b.userId, periodStart: pStart, periodEnd: pEnd,
          issueDate: isDraft ? null : issue, dueDate: isDraft ? null : due,
          status, ...totals,
          paidAmount: paidAt ? totals.total : 0n,
          approvedAt: isDraft ? null : issue, sentAt: isDraft ? null : issue, paidAt,
          items: { create: items },
        },
      });

      if (bookingHours) {
        const start = new Date(items.find((i) => i.category === "MEETING_ROOM")!.date as Date);
        start.setUTCHours(between(6, 12), 30, 0, 0);
        await db.booking.create({
          data: { branchId: branch.id, spaceId: pick(rooms).id, userId: b.userId, startAt: start, endAt: new Date(start.getTime() + bookingHours * 3_600_000), status: "COMPLETED", price: branch.meetingRoomHourly * BigInt(bookingHours), invoiceId: inv.id },
        });
      }

      if (isDraft) continue;

      // SMS trail
      const sms: { kind: SmsKind; at: Date; body: string }[] = [
        { kind: "INVOICE_ISSUED", at: issue, body: `فاکتور ${inv.number} صادر شد. مهلت پرداخت: ۷ روز.` },
      ];
      if (!paidAt || paidAt > addDays(due, -2)) sms.push({ kind: "DUE_REMINDER", at: addDays(due, -2), body: `یادآوری: سررسید فاکتور ${inv.number} دو روز دیگر است.` });
      if (lateFee > 0n) {
        sms.push({ kind: "OVERDUE_REMINDER", at: addDays(due, 1), body: `فاکتور ${inv.number} از سررسید گذشته است. روزانه ۱٪ جریمه اضافه می‌شود.` });
        sms.push({ kind: "LATE_FEE_APPLIED", at: addDays(due, 3), body: `جریمه دیرکرد به فاکتور ${inv.number} اضافه شد.` });
      }
      if (paidAt) sms.push({ kind: "PAYMENT_RECEIVED", at: paidAt, body: `پرداخت فاکتور ${inv.number} ثبت شد. سپاس.` });
      await db.smsLog.createMany({
        data: sms.filter((s) => s.at <= now).map((s) => ({ kind: s.kind, to: b.mobile, body: s.body, status: "SENT" as const, invoiceId: inv.id, createdAt: s.at })),
      });

      if (paidAt) {
        const rate = rateAt(paidAt);
        const method: PaymentMethod = rand() < 0.7 ? "BANK_TRANSFER" : "CARD_TO_CARD";
        await db.payment.create({
          data: {
            branchId: branch.id, userId: b.userId, amount: totals.total, method, status: "CONFIRMED", paidAt,
            reference: String(between(100000000, 999999999)), usdRate: rate,
            usdAmount: new Prisma.Decimal((Number(totals.total) / Number(rate)).toFixed(2)), rateSource: "demo",
            confirmedById: admin.id, confirmedAt: addDays(paidAt, between(0, 1)),
            allocations: { create: { invoiceId: inv.id, amount: totals.total } },
          },
        });
      }
    }
  }

  // two members reported a bank transfer that the admin still has to confirm
  const overdue = await db.invoice.findMany({ where: { branchId: branch.id, status: "OVERDUE" }, take: 2, include: { user: true } });
  for (const inv of overdue) {
    const paidAt = addDays(now, -1);
    await db.payment.create({
      data: {
        branchId: branch.id, userId: inv.userId, amount: inv.total, method: "BANK_TRANSFER", status: "PENDING", paidAt,
        reference: String(between(100000000, 999999999)), submittedById: inv.userId,
        allocations: { create: { invoiceId: inv.id, amount: inv.total } },
      },
    });
  }

  // ── upcoming meeting-room bookings ──
  const someMembers = billed.slice(0, 12);
  for (let i = 0; i < 10; i++) {
    const start = addDays(now, between(0, 6));
    start.setUTCHours(between(5, 13), rand() < 0.5 ? 0 : 30, 0, 0);
    const hours = between(1, 2);
    await db.booking.create({
      data: {
        branchId: branch.id, spaceId: pick(rooms).id, userId: pick(someMembers).userId, title: pick(["جلسه تیم", "مصاحبه", "جلسه با مشتری", "ورکشاپ"]),
        startAt: start, endAt: new Date(start.getTime() + hours * 3_600_000), status: i < 7 ? "APPROVED" : "REQUESTED", price: branch.meetingRoomHourly * BigInt(hours),
      },
    });
  }
  const guestStart = addDays(now, 2);
  guestStart.setUTCHours(10, 30, 0, 0);
  await db.booking.create({
    data: { branchId: branch.id, spaceId: rooms[0].id, guestName: "شرکت مهمان (بیرونی)", guestMobile: "09129999999", title: "جلسه سرمایه‌گذاری", startAt: guestStart, endAt: new Date(guestStart.getTime() + 2 * 3_600_000), status: "REQUESTED", price: 18_000_000n },
  });

  // ── announcements ──
  await db.announcement.createMany({
    data: [
      { branchId: branch.id, title: "سیستم جدید پرداخت آنلاین", body: "از این ماه فاکتورها از طریق پیامک و پنل اعضا ارسال می‌شوند و امکان پرداخت آنلاین فعال است.", pinned: true, createdById: admin.id },
      { branchId: branch.id, title: "سرویس آسانسور", body: "پنجشنبه از ساعت ۸ تا ۱۰ صبح آسانسور شماره ۲ در دست تعمیر است.", createdById: admin.id, publishAt: addDays(now, -3) },
    ],
  });

}

async function main() {
  console.log("Resetting tables…");
  await db.$transaction([
    db.auditLog.deleteMany(), db.smsLog.deleteMany(), db.paymentAllocation.deleteMany(), db.payment.deleteMany(),
    db.booking.deleteMany(), db.invoiceItem.deleteMany(), db.invoice.deleteMany(), db.contract.deleteMany(),
    db.otpCode.deleteMany(), db.announcement.deleteMany(), db.catalogItem.deleteMany(), db.rateHistory.deleteMany(),
  ]);
  await db.user.updateMany({ data: { companyId: null } });
  await db.company.deleteMany();
  await db.user.deleteMany();
  await db.space.deleteMany();
  await db.branch.deleteMany();

  const now = new Date();

  // ── USD rate history (demo values, not real market data) ──
  const rateDays = 130;
  const rates: { at: Date; rate: bigint }[] = [];
  let r = 1_000_000;
  for (let d = rateDays; d >= 0; d--) {
    r = Math.round(r * (1 + (rand() - 0.45) * 0.012));
    rates.push({ at: addDays(now, -d), rate: BigInt(r) });
  }
  await db.rateHistory.createMany({ data: rates.map((x) => ({ currency: "USD", rate: x.rate, source: "demo", fetchedAt: x.at })) });
  const rateAt = (d: Date) => [...rates].reverse().find((x) => x.at <= d)?.rate ?? rates[0].rate;

  await db.user.create({ data: { role: "SUPER_ADMIN", firstName: "مدیر", lastName: "کل", mobile: "09120000000" } });

  await seedBranch(
    {
      code: "THR", name: "اکسپند تهران", nameEn: "XPand Tehran", address: "تهران، خیابان ولیعصر، برج کیان، طبقه ۱۵", phone: "+98 21 4140 600",
      adminMobile: "09120000001", adminLastName: "شعبه تهران",
      desks: 50, dedicated: 30, offices: [4, 4, 4, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], brands: brands.slice(0, 20), rooms: 2,
    },
    now,
    rateAt,
  );
  // A smaller second branch so the super admin's branch switcher has something to switch to.
  await seedBranch(
    {
      code: "VNK", name: "اکسپند ونک", nameEn: "XPand Vanak", address: "تهران، میدان ونک، خیابان ملاصدرا، پلاک ۴۰", phone: "+98 21 8800 4400",
      adminMobile: "09120000002", adminLastName: "شعبه ونک",
      desks: 16, dedicated: 8, offices: [4, 3, 3, 2, 2, 2], brands: vanakBrands, rooms: 1,
    },
    now,
    rateAt,
  );

  const counts = await Promise.all([db.user.count(), db.invoice.count(), db.payment.count(), db.booking.count()]);
  const late = await db.invoice.count({ where: { lateFeeAmount: { gt: 0 } } });
  const issued = await db.invoice.count({ where: { status: { not: "DRAFT" } } });
  console.log(`users=${counts[0]} invoices=${counts[1]} payments=${counts[2]} bookings=${counts[3]} late=${late}/${issued} (${Math.round((late / issued) * 100)}%)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
