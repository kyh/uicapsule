import { mcpGuide, mcpPage } from "#/lib/agent/site-pages.ts";

import { InstallGuideView, installMetadata } from "../_components/install-guide.tsx";
import { Showcase } from "../_components/showcase.tsx";

export const metadata = installMetadata(mcpGuide);

const Page = () => (
  <InstallGuideView
    guide={mcpGuide}
    page={mcpPage}
    showcase={<Showcase features={mcpGuide.features} />}
  />
);

export default Page;
