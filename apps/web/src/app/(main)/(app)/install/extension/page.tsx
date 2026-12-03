import { extensionGuide, extensionPage } from "#/lib/agent/site-pages.ts";

import { ExtensionDemo } from "../_components/extension-demo.tsx";
import { InstallGuideView, installMetadata } from "../_components/install-guide.tsx";

export const metadata = installMetadata(extensionGuide);

const Page = () => (
  <InstallGuideView demo={<ExtensionDemo />} guide={extensionGuide} page={extensionPage} />
);

export default Page;
