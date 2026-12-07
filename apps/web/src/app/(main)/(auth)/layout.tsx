import type { Metadata } from "next";

import { Footer } from "#/components/footer.tsx";
import { Header } from "#/components/header.tsx";
import { SiteFrame } from "#/components/site-frame.tsx";

export const metadata: Metadata = {
  description: "Sign in to UICapsule.",
  robots: { follow: false, index: false },
  title: "Authentication",
};

/** The same frame, header and footer as the rest of the app, with the page centred in what's left. */
const Layout = (props: LayoutProps<"/">) => (
  <SiteFrame>
    <Header className="bg-background sticky top-0 z-10 border-b" />
    <main className="flex min-h-[calc(100dvh-(--spacing(32)))] items-center justify-center p-6 select-text sm:p-8 lg:py-16">
      {props.children}
    </main>
    <Footer />
  </SiteFrame>
);

export default Layout;
