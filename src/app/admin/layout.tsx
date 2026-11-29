import { Shell } from "@/components/shell";

const nav = [
  { href: "/admin", label: "داشبورد" },
  { href: "/admin/occupancy", label: "وضعیت فضاها" },
  { href: "/admin/members", label: "اعضا" },
  { href: "/admin/companies", label: "برندها" },
  { href: "/admin/spaces", label: "فضاها" },
  { href: "/admin/contracts", label: "قراردادها" },
  { href: "/admin/sms", label: "پیامک‌ها" },
  { href: "/admin/settings", label: "تنظیمات شعبه" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Shell title="پنل مدیریت" nav={nav}>
      {children}
    </Shell>
  );
}
