import type { Metadata } from "next";

import { AuthShowcase } from "./_components/auth-showcase.tsx";

export const metadata: Metadata = {
  description: "Sign in to UICapsule.",
  robots: { follow: false, index: false },
  title: "Authentication",
};

/** A split screen: the form on one half, wireframes of gallery components on the other. */
const Layout = (props: LayoutProps<"/">) => (
  <div className="grid min-h-dvh lg:grid-cols-2">
    <main className="flex justify-center px-6 pt-16 pb-10 select-text sm:items-center sm:py-10">
      {props.children}
    </main>
    <AuthShowcase />
  </div>
);

export default Layout;
