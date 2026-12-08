import { Header } from "#/components/header.tsx";
import { Footer } from "#/components/footer.tsx";
import { BlueprintFrame } from "#/components/site-frame.tsx";

const Layout = ({ children }: LayoutProps<"/">) => (
  <div className="overflow-x-clip">
    <div className="bg-background sticky top-0 z-10 border-b">
      <Header className="mx-auto max-w-[1440px] lg:px-14" />
    </div>
    <BlueprintFrame>
      {children}
      <Footer />
    </BlueprintFrame>
  </div>
);

export default Layout;
