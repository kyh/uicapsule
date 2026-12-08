import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";

export const metadata: Metadata = {
  description: "Sign in to UICapsule.",
  robots: { follow: false, index: false },
  title: "Authentication",
};

const line = "var(--foreground)";

const fade = "radial-gradient(#fff 30%, transparent 100%)";

const columns: CSSProperties = {
  backgroundImage: `linear-gradient(90deg, transparent calc(50% - 0.5px), ${line} calc(50% - 0.5px), ${line} calc(50% + 0.5px), transparent calc(50% + 0.5px))`,
  backgroundSize: "96px 96px",
  mask: `repeating-linear-gradient(#fff 0 6px, transparent 6px 10px), ${fade}`,
  maskComposite: "intersect",
};

const rows: CSSProperties = {
  backgroundImage: `linear-gradient(transparent calc(50% - 0.5px), ${line} calc(50% - 0.5px), ${line} calc(50% + 0.5px), transparent calc(50% + 0.5px))`,
  backgroundSize: "96px 96px",
  mask: `repeating-linear-gradient(to right, #fff 0 6px, transparent 6px 10px), ${fade}`,
  maskComposite: "intersect",
};

const legalLinkClassName = "hover:text-foreground underline underline-offset-4 transition";

/** One centred column on a dashed grid: the logo on top, the form in the middle, the legal line at the foot. */
const Layout = (props: LayoutProps<"/">) => (
  <div className="from-background to-muted dark:from-muted dark:to-background relative isolate flex min-h-dvh flex-col items-center gap-8 bg-linear-to-b px-4 select-text">
    <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-15" style={columns} />
    <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-15" style={rows} />
    <header className="pt-12">
      <Link
        href="/"
        aria-label="UICapsule home"
        className="focus-visible:ring-ring/50 block rounded-lg outline-none focus-visible:ring-3"
      >
        <Logo aria-hidden="true" className="text-foreground size-10" />
      </Link>
    </header>
    <main className="flex w-full flex-1 items-center justify-center">{props.children}</main>
    <footer className="text-muted-foreground flex flex-col items-center gap-2 pb-12 text-center text-xs text-balance">
      <p>
        By continuing you agree to the{" "}
        <Link className={legalLinkClassName} href="/terms">
          Terms of Use
        </Link>{" "}
        and{" "}
        <Link className={legalLinkClassName} href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
      <p>©2026 Kaiyu Hsu</p>
    </footer>
  </div>
);

export default Layout;
