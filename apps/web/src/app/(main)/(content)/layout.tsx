import { Header } from "#/components/header.tsx";
import { SiteFrame } from "#/components/site-frame.tsx";

const Layout = ({ children }: LayoutProps<"/">) => (
  <SiteFrame>
    <Header />
    {children}
  </SiteFrame>
);

export default Layout;
