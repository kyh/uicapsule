import { mcpGuide, mcpPage } from "#/lib/agent/site-pages.ts";

import { McpDemo } from "../_components/mcp-demo.tsx";
import { InstallGuideView, installMetadata } from "../_components/install-guide.tsx";

export const metadata = installMetadata(mcpGuide);

const Page = () => <InstallGuideView demo={<McpDemo />} guide={mcpGuide} page={mcpPage} />;

export default Page;
