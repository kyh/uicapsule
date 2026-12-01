import { Header } from "@/components/header";
import { SiteFrame } from "@/components/site-frame";

const Layout = ({ children }: LayoutProps<"/">) => (
  <SiteFrame>
    <Header />
    {children}
  </SiteFrame>
);

export default Layout;
