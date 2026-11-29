// Tailwind class strings shared by server and client components. Built on the tokens in globals.css.

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

export const inputCls =
  "h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-3 outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-50 disabled:bg-subtle disabled:text-ink-3 aria-invalid:border-danger";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-button hover:bg-brand-700",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-subtle",
  ghost: "text-ink-2 hover:bg-canvas hover:text-ink",
  danger: "border border-danger-bg bg-surface text-danger hover:bg-danger-bg",
};
const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 rounded-[10px] px-3 text-xs",
  md: "h-10 gap-2 rounded-control px-4 text-sm",
};

export function buttonCls(variant: Variant = "primary", size: Size = "md") {
  return `inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-[1.1em] ${focusRing} ${variants[variant]} ${sizes[size]}`;
}

/** Kept for existing call sites. */
export const btnCls = buttonCls("primary");
export const btnGhostCls = buttonCls("secondary");

// Sidebar links (used by the client NavLink and its server fallback)
export const navCls = (active: boolean) =>
  `group relative flex h-[42px] items-center gap-3 rounded-xl px-3 text-sm transition outline-none focus-visible:ring-2 focus-visible:ring-copper ${
    active ? "bg-side-2 font-semibold text-white" : "font-medium text-side-text hover:bg-side-2/60 hover:text-white"
  }`;
export const navIconCls = (active: boolean) => `size-5 shrink-0 ${active ? "text-copper" : "text-side-muted group-hover:text-side-text"}`;
