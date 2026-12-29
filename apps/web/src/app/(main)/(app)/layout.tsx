import { Header } from "#/components/header.tsx";
import { Footer } from "#/components/footer.tsx";
import { BlueprintFrame } from "#/components/site-frame.tsx";

const Layout = ({ children }: LayoutProps<"/">) => (
  <div className="overflow-x-clip">
    <div className="bg-background sticky top-0 z-10 border-b">
      <div className="mx-auto max-w-360 lg:px-10">
        <Header />
      </div>
    </div>
    <BlueprintFrame>
      {children}
      <Footer />
    </BlueprintFrame>
  </div>
);

export default Layout;
