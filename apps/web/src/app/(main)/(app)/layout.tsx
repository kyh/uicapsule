import { Header } from "#/components/header.tsx";
import { Footer } from "#/components/footer.tsx";
import { SiteFrame } from "#/components/site-frame.tsx";

const Layout = ({ children }: LayoutProps<"/">) => (
  <SiteFrame>
    <Header className="bg-background sticky top-0 z-10 border-b" />
    {children}
    <Footer />
  </SiteFrame>
);

export default Layout;
