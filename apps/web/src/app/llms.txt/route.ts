import { renderLlmsTxt } from "#/lib/agent/llms-txt.ts";
import { getAllComponents } from "#/lib/references/component-data.ts";

/**
 * `/llms.txt` — the llmstxt.org index. Serves the complete catalog, including
 * components the grid keeps unlisted, because this file exists precisely to be
 * the machine-readable superset of what the UI curates.
 */
export const GET = async () => {
  const components = await getAllComponents();

  return new Response(renderLlmsTxt(components), {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
};
