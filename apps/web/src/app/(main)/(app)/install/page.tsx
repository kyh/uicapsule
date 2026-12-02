import { JsonLd } from "#/components/json-ld.tsx";
import { installIndexPage } from "#/lib/agent/site-pages.ts";
import { buildProsePageGraph } from "#/lib/agent/structured-data.ts";

import { ProsePageView } from "../_components/prose-page.tsx";
import { installMetadata } from "./_components/install-guide.tsx";

export const metadata = installMetadata(installIndexPage);

const Page = () => (
  <>
    <JsonLd node={buildProsePageGraph(installIndexPage)} />
    <ProsePageView page={installIndexPage} />
  </>
);

export default Page;
