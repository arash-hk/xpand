import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Building2,
  FileText,
  Clock,
  Wallet,
  MessageSquare,
  ShieldCheck,
  CircleCheck,
} from "lucide-react";
import { Logo } from "@/components/sidebar-frame";

export const metadata = {
  title: "اکسپند | سامانه‌ی مدیریت فضای کار اشتراکی",
  description: "مدیریت اعضا، قراردادها، فاکتور خودکار، پرداخت و رزرو اتاق جلسات — همه در یک سامانه.",
};

const features = [
  { icon: FileText, title: "فاکتور خودکار", body: "اول هر ماه فاکتور همه‌ی اعضا از روی قراردادها ساخته می‌شود؛ شماره‌گذاری، مالیات و PDF انگلیسی آماده." },
  { icon: Clock, title: "جریمه و یادآوری", body: "معوقات به‌صورت خودکار جریمه‌ی روزانه می‌خورند و پیامک یادآوری برای بدهکارها ارسال می‌شود." },
  { icon: Wallet, title: "پرداخت و نرخ دلار", body: "پرداخت آنلاین، ثبت حواله با رسید و تأیید ادمین؛ نرخ دلار آزاد روز هر پرداخت ثبت می‌شود." },
  { icon: CalendarDays, title: "رزرو اتاق جلسات", body: "تقویم هفتگی با بازه‌های نیم‌ساعته؛ مهمان بیرونی هم می‌تواند بدون حساب درخواست رزرو بدهد." },
  { icon: Building2, title: "چند شعبه", body: "مدیریت همه‌ی شعبه‌ها از یک پنل؛ سوپر ادمین بین شعبه‌ها جابه‌جا می‌شود و هر صفحه شعبه‌آگاه است." },
  { icon: MessageSquare, title: "پیامک و اطلاعیه", body: "کد ورود، صدور فاکتور و یادآوری‌ها با پیامک؛ اطلاعیه برای همه‌ی اعضای فعال." },
];

const stats = [
  { value: "۱۰۰+", label: "عضو فعال" },
  { value: "۲", label: "شعبه" },
  { value: "۱۰۰٪", label: "فاکتور خودکار" },
  { value: "۲۴/۷", label: "پنل عضو" },
];

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <Logo />
            <b className="text-lg text-ink">اکسپند</b>
          </div>
          <nav className="hidden items-center gap-7 text-sm text-ink-2 md:flex">
            <a href="#features" className="transition hover:text-ink">امکانات</a>
            <a href="#how" className="transition hover:text-ink">چطور کار می‌کند</a>
            <a href="#contact" className="transition hover:text-ink">تماس</a>
          </nav>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-button transition hover:bg-brand-700"
          >
            ورود به پنل <ArrowLeft className="size-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-side text-white">
        <div aria-hidden className="absolute -top-48 -right-40 size-[620px] rounded-full bg-copper/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-56 -left-40 size-[520px] rounded-full bg-brand-600/50 blur-3xl" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "32px 32px" }}
        />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-side-line bg-side-2/60 px-3.5 py-1.5 text-xs font-medium text-side-text">
              <span className="size-1.5 rounded-full bg-copper" />
              سامانه‌ی مدیریت فضای کار اشتراکی
            </span>
            <h1 className="mt-6 text-4xl leading-[1.15] font-black sm:text-5xl lg:text-[3.4rem]">
              فضای کارت را
              <span className="relative mx-2 inline-block">
                <span className="relative z-10 bg-gradient-to-l from-copper to-[#e9a572] bg-clip-text text-transparent">بی‌دردسر</span>
              </span>
              مدیریت کن
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-side-text">
              اعضا، قراردادها، فاکتور ماهانه، پرداخت و رزرو اتاق جلسات — همه در یک‌جا. فاکتورها خودکار صادر می‌شوند و بدهکارها خودشان یادآوری می‌گیرند.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-control bg-copper px-6 py-3 text-base font-bold text-white shadow-button transition hover:brightness-105"
              >
                ورود به پنل <ArrowLeft className="size-5" />
              </Link>
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-control border border-side-line bg-side-2/50 px-6 py-3 text-base font-semibold text-white transition hover:bg-side-2"
              >
                <CalendarDays className="size-5" /> رزرو اتاق جلسات
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-side-text">
              {["بدون نصب", "پنل فارسی و راست‌چین", "آماده‌ی چند شعبه"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CircleCheck className="size-4 text-copper" /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Dashboard preview */}
          <div className="relative">
            <div className="rounded-card border border-white/10 bg-white/[0.04] p-3 shadow-2xl backdrop-blur-sm">
              <div className="rounded-[1rem] bg-canvas p-5 text-ink">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-ink-3">داشبورد شعبه</div>
                    <div className="mt-0.5 text-base font-extrabold">نمای کلی امروز</div>
                  </div>
                  <span className="rounded-full bg-copper-soft px-2.5 py-1 text-[11px] font-semibold text-copper">زنده</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-control border border-line bg-surface p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-ink-3"><Wallet className="size-3.5" /> مطالبات معوق</div>
                    <div className="mt-1 text-lg font-black text-danger">۲۹۱٫۹م</div>
                    <div className="text-[10px] text-ink-3">۱۰ فاکتور · ۱۰ عضو</div>
                  </div>
                  <div className="rounded-control border border-line bg-surface p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-ink-3"><Building2 className="size-3.5" /> اعضای فعال</div>
                    <div className="mt-1 text-lg font-black">۱۳۴</div>
                    <div className="text-[10px] text-ink-3">۲ شعبه</div>
                  </div>
                </div>
                <div className="mt-3 rounded-control border border-line bg-surface p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-ink-3">
                    <span>فاکتورهای اخیر</span><span>مانده</span>
                  </div>
                  {[
                    ["THR-1405-00088", "۲۱٫۲م"],
                    ["THR-1405-00101", "۱۵٫۶م"],
                    ["THR-1405-00113", "۱۵٫۵م"],
                  ].map(([no, amt]) => (
                    <div key={no} className="flex items-center justify-between border-t border-line py-1.5 text-xs first:border-0">
                      <span className="font-mono text-ink-2" dir="ltr">{no}</span>
                      <span className="font-semibold text-danger">{amt} ت</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden rounded-control border border-line bg-surface px-4 py-3 text-ink shadow-card sm:block">
              <div className="flex items-center gap-2 text-xs font-semibold text-success">
                <CircleCheck className="size-4" /> فاکتور صادر شد · پیامک رفت
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-5 py-10 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-3xl font-black text-brand-600">{s.value}</div>
              <div className="mt-1 text-sm text-ink-2">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-5 py-20">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-3xl font-black text-ink">هرچه یک فضای کار لازم دارد</h2>
          <p className="mt-3 text-ink-2">از قرارداد تا پرداخت، بدون کار دستی و بدون اکسل.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-card border border-line bg-surface p-6 shadow-card transition hover:border-line-strong">
              <div className="flex size-11 items-center justify-center rounded-control bg-copper-soft text-copper">
                <f.icon className="size-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-ink">{f.title}</h3>
              <p className="mt-2 text-sm leading-7 text-ink-2">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-line bg-subtle">
        <div className="mx-auto w-full max-w-6xl px-5 py-20">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-3xl font-black text-ink">در سه قدم</h2>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              ["۱", "عضو و قرارداد را ثبت کن", "فضا، مبلغ ماهانه و بازه‌ی قرارداد؛ ظرفیت هر میز و اتاق خودکار کنترل می‌شود."],
              ["۲", "فاکتورها خودکار صادر می‌شوند", "اول هر ماه پیش‌نویس‌ها ساخته می‌شوند؛ با یک کلیک تأیید و پیامک صادر کن."],
              ["۳", "پرداخت و پیگیری", "عضو آنلاین پرداخت می‌کند یا حواله ثبت می‌کند؛ معوقات خودکار جریمه و یادآوری می‌گیرند."],
            ].map(([n, title, body]) => (
              <div key={n} className="relative rounded-card border border-line bg-surface p-6 shadow-card">
                <div className="flex size-10 items-center justify-center rounded-full bg-brand-600 text-lg font-black text-white">{n}</div>
                <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-ink-2">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="contact" className="mx-auto w-full max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-card bg-side px-8 py-14 text-center text-white">
          <div aria-hidden className="absolute -top-24 right-10 size-72 rounded-full bg-copper/25 blur-3xl" />
          <div className="relative">
            <ShieldCheck className="mx-auto size-10 text-copper" />
            <h2 className="mt-4 text-3xl font-black">آماده‌ی شروع هستید؟</h2>
            <p className="mx-auto mt-3 max-w-md text-side-text">وارد پنل شوید و فضای کارتان را از همین امروز منظم کنید.</p>
            <Link
              href="/login"
              className="mt-7 inline-flex items-center gap-2 rounded-control bg-copper px-7 py-3 text-base font-bold text-white shadow-button transition hover:brightness-105"
            >
              ورود به پنل <ArrowLeft className="size-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-ink-3 sm:flex-row">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="text-ink-2">اکسپند تهران</span>
          </div>
          <p>© اکسپند تهران — تمام حقوق محفوظ است.</p>
        </div>
      </footer>
    </div>
  );
}
