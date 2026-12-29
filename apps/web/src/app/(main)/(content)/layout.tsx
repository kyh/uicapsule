import { Header } from "#/components/header.tsx";

/** The workspace spans the window, so nothing here caps its width. */
const Layout = ({ children }: LayoutProps<"/">) => (
  <>
    <Header />
    {children}
  </>
);

export default Layout;
