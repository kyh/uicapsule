import { extensionGuide, extensionPage } from "#/lib/agent/site-pages.ts";

import { InstallGuideView, installMetadata } from "../_components/install-guide.tsx";
import { Showcase } from "../_components/showcase.tsx";

export const metadata = installMetadata(extensionGuide);

const Page = () => (
  <InstallGuideView
    guide={extensionGuide}
    page={extensionPage}
    showcase={<Showcase features={extensionGuide.features} />}
  />
);

export default Page;
