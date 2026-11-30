import { AlarmClock, Armchair, Banknote, CalendarDays, Megaphone, Building2, FileText, House, LayoutGrid, MapPinned, MessageSquare, Receipt, Settings, Users } from "lucide-react";
import { Shell, type NavItem } from "@/components/shell";

const nav: NavItem[] = [
  { href: "/admin", label: "داشبورد", icon: <House />, section: "منوی اصلی" },
  { href: "/admin/occupancy", label: "وضعیت فضاها", icon: <LayoutGrid />, section: "منوی اصلی" },
  { href: "/admin/members", label: "اعضا", icon: <Users />, section: "منوی اصلی" },
  { href: "/admin/companies", label: "برندها", icon: <Building2 />, section: "منوی اصلی" },
  { href: "/admin/spaces", label: "فضاها", icon: <Armchair />, section: "منوی اصلی" },
  { href: "/admin/contracts", label: "قراردادها", icon: <FileText />, section: "منوی اصلی" },
  { href: "/admin/bookings", label: "رزرو اتاق جلسات", icon: <CalendarDays />, section: "منوی اصلی" },
  { href: "/admin/invoices", label: "فاکتورها", icon: <Receipt />, section: "مالی و ارتباطات" },
  { href: "/admin/payments", label: "پرداخت‌ها", icon: <Banknote />, section: "مالی و ارتباطات" },
  { href: "/admin/overdue", label: "معوقات", icon: <AlarmClock />, section: "مالی و ارتباطات" },
  { href: "/admin/announcements", label: "اطلاعیه‌ها", icon: <Megaphone />, section: "مالی و ارتباطات" },
  { href: "/admin/sms", label: "پیامک‌ها", icon: <MessageSquare />, section: "مالی و ارتباطات" },
  { href: "/admin/branches", label: "شعبه‌ها", icon: <MapPinned />, superOnly: true },
  { href: "/admin/settings", label: "تنظیمات شعبه", icon: <Settings />, bottom: true },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Shell title="پنل مدیریت" nav={nav}>
      {children}
    </Shell>
  );
}
