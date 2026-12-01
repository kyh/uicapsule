import { extensionGuide, extensionPage } from "#/lib/agent/site-pages.ts";

import { InstallGuideView, installMetadata } from "../_components/install-guide.tsx";

export const metadata = installMetadata(extensionGuide);

const Page = () => <InstallGuideView guide={extensionGuide} page={extensionPage} />;

export default Page;
