import { House } from "lucide-react";
import { Shell, type NavItem } from "@/components/shell";

const nav: NavItem[] = [{ href: "/panel", label: "خانه", icon: <House /> }];

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Shell title="پنل اعضا" nav={nav}>
      {children}
    </Shell>
  );
}
