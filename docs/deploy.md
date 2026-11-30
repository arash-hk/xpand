# راه‌اندازی روی سرور

اپ با Docker بالا می‌آید: اپ، دیتابیس Postgres، Caddy (گواهی HTTPS خودکار) و یک کانتینر «ops» برای کارهای شبانه و ساعتی و بکاپ روزانه. همه در `docker-compose.prod.yml`.

## ۱. چه چیزی بخرید

| مورد | پیشنهاد |
|---|---|
| سرور مجازی (VPS) | **دیتاسنتر داخل ایران** (درگاه‌ها و پنل‌های پیامکی معمولاً IP ایران می‌خواهند). Ubuntu 24.04، حداقل **۲ هسته، ۴ گیگ رم، ۵۰ گیگ SSD**. برای دمو و ۱۰۰ تا ۲۰۰ عضو کافی است. |
| دامنه | فعلاً برای تست `xpandcorp.xyz`. در پنل DNS دامنه یک رکورد **A** با نام `app` و مقدار IP سرور بسازید ← `app.xpandcorp.xyz`. ریشه‌ی دامنه برای لندینگ آزاد می‌ماند. |
| بکاپ بیرون از سرور | یک فضای ذخیره‌سازی جدا (Object Storage هاست یا هر جای دیگر) برای نسخه‌ی دوم بکاپ‌ها. |

نکته‌ی ایران: Docker Hub و گاهی npm از IP ایران بسته‌اند. اگر هاست میرور خودش را ندارد (مثل بلوسرور)، از میرورهای عمومی بند ۳ استفاده کنید.

## ۲. آماده‌سازی سرور (یک بار)

```bash
# با کاربر root یا sudo
apt update && apt upgrade -y
apt install -y docker.io docker-compose-v2 git ufw
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

ورود به سرور فقط با **کلید SSH** باشد، نه رمز.

## ۳. میرورها (سرور داخل ایران)

**داکر.** همه‌ی ایمیج‌های این پروژه از Docker Hub هستند (`node`، `postgres`، `caddy`، `alpine`)، پس میرور داکر همه را پوشش می‌دهد. چند میرور بگذارید تا اگر یکی خوابید، بعدی امتحان شود. `/etc/docker/daemon.json`:

```json
{
  "registry-mirrors": [
    "https://docker.arvancloud.ir",
    "https://mirror-docker.runflare.com",
    "https://docker-mirror.liara.ir",
    "https://docker.iranserver.com",
    "https://hub.hamdocker.ir",
    "https://docker.kernel.ir"
  ]
}
```

```bash
systemctl restart docker
docker pull alpine:3.20   # تست: اگر پایین آمد، میرور کار می‌کند
```

این میرورها عمومی و غیررسمی‌اند و ممکن است عوض شوند؛ فهرست به‌روز: [Mirava](https://github.com/MiravaOrg/Mirava).

**npm، apt، Prisma (هنگام build).** اول بدون میرور امتحان کنید. اگر `docker compose ... build` روی `npm ci`، `apt-get` یا دانلود موتور Prisma (`binaries.prisma.sh`) گیر کرد، در `.env` پر کنید و دوباره build بگیرید:

| کلید | کاربرد |
|---|---|
| `NPM_REGISTRY` | آدرس یک میرور npm (مثلاً از فهرست Mirava) |
| `APT_MIRROR` | میرور Debian به شکل `http://<میرور>` (جایگزین `deb.debian.org`) |
| `PRISMA_ENGINES_MIRROR` | میرور موتورهای Prisma، اگر `binaries.prisma.sh` باز نبود |

## ۴. نصب اپ

```bash
git clone <آدرس مخزن> /opt/xpand && cd /opt/xpand
cp .env.example .env
```

در `.env` این‌ها را پر کنید (بقیه پیش‌فرض بماند):

| کلید | مقدار |
|---|---|
| `DOMAIN` | `app.xpandcorp.xyz` |
| `APP_URL` | `https://app.xpandcorp.xyz` (برای برگشت از درگاه) |
| `POSTGRES_PASSWORD` | یک رمز طولانی تصادفی |
| `AUTH_SECRET` | خروجی `openssl rand -base64 48` |
| `CRON_SECRET` | خروجی `openssl rand -hex 24` |
| `DEMO_SHOW_OTP` | برای جلسه‌ی دمو `true` (کد ورود روی صفحه دیده می‌شود)؛ بعد از وصل شدن پنل پیامکی `false` |
| `SMS_PROVIDER`، `PAYMENT_GATEWAY`، `RATE_PROVIDER` | فعلاً `mock` |

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec app npm run db:seed   # فقط برای دمو: داده‌ی نمونه
```

چند دقیقه بعد `https://<DOMAIN>` باز می‌شود (Caddy گواهی را خودش می‌گیرد) و `https://<DOMAIN>/api/health` باید `{"ok":true}` بدهد.

**گواهی HTTPS:** Caddy گواهی را از Let's Encrypt می‌گیرد و برای این کار سرورهای خارجی Let's Encrypt باید از پورت ۸۰ به سرور برسند. اگر دسترسی بین‌الملل سرور ایرانی قطع یا محدود باشد، گرفتن گواهی شکست می‌خورد (`logs caddy` را ببینید). راه‌ها: دامنه را پشت CDN ابرآروان ببرید و SSL را آنجا بگیرید، یا گواهی را با چالش DNS بگیرید.

**هشدار:** `db:seed` همه‌ی داده‌ها را پاک می‌کند. بعد از شروع کار واقعی هرگز اجرایش نکنید.

## ۵. کارهای خودکار

کانتینر `ops` با ساعت تهران:

| زمان | کار |
|---|---|
| هر ساعت، دقیقه‌ی ۵ | نرخ دلار + یادآوری رزرو اتاق جلسات (`/api/cron/hourly`) |
| هر شب ۰۰:۳۰ | پیش‌نویس فاکتورها (روز ۱ام ماه)، معوق کردن، جریمه، یادآوری‌ها (`/api/cron/daily`) |
| هر شب ۰۳:۱۵ | بکاپ دیتابیس و فایل‌ها در `backups/` (۱۴ روز نگه داشته می‌شود) |

گزارش‌ها: `backups/cron.log` و `backups/backup.log`.

**بکاپ دوم:** پوشه‌ی `backups/` را هر شب به فضایی بیرون از سرور هم کپی کنید (rsync یا ابزار هاست). بکاپی که فقط روی همان سرور است، با خرابی سرور از دست می‌رود.

## ۶. برگرداندن بکاپ

```bash
cd /opt/xpand
sh deploy/restore.sh backups/2026-12-01_0315
```

دیتابیس و فایل‌ها با نسخه‌ی آن پوشه جایگزین می‌شوند (قبلش تأیید می‌خواهد). این روند روی دیتابیس محلی تست شده است.

## ۷. به‌روزرسانی اپ

```bash
cd /opt/xpand && git pull
docker compose -f docker-compose.prod.yml up -d --build
```

مایگریشن‌های دیتابیس موقع بالا آمدن اپ خودکار اجرا می‌شوند. قبل از هر به‌روزرسانی بزرگ، یک بکاپ دستی بگیرید:

```bash
docker compose -f docker-compose.prod.yml exec ops sh /ops/backup.sh
```

## ۸. عیب‌یابی

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f app
docker compose -f docker-compose.prod.yml logs caddy   # مشکل گواهی/دامنه
```

## وقتی سرویس‌های واقعی آمدند

- پنل پیامکی: یک `SmsProvider` در `src/lib/sms.ts` و `SMS_PROVIDER=<نام>`، بعد `DEMO_SHOW_OTP=false`.
- درگاه: پیاده‌سازی `start`/`verify` در `src/lib/gateway.ts` و `PAYMENT_GATEWAY=<نام>`.
- نرخ دلار: `RATE_PROVIDER=http` و `RATE_API_URL` (و `RATE_API_URL_2` برای پشتیبان).
