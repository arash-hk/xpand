import { Shell } from "@/components/shell";

const nav = [{ href: "/panel", label: "خانه" }];

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Shell title="پنل اعضا" nav={nav}>
      {children}
    </Shell>
  );
}
