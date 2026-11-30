import { CalendarDays, House, Receipt, UserRound } from "lucide-react";
import { Shell, type NavItem } from "@/components/shell";

const nav: NavItem[] = [
  { href: "/panel", label: "خانه", icon: <House /> },
  { href: "/panel/invoices", label: "فاکتورها و پرداخت", icon: <Receipt /> },
  { href: "/panel/bookings", label: "رزرو اتاق جلسات", icon: <CalendarDays /> },
  { href: "/panel/profile", label: "پروفایل", icon: <UserRound />, bottom: true },
];

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Shell title="پنل اعضا" nav={nav}>
      {children}
    </Shell>
  );
}
