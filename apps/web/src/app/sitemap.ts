import { buildSitemapEntries } from "#/lib/agent/sitemap-entries.ts";
import { getAllComponents } from "#/lib/references/component-data.ts";

/**
 * Every indexable URL. Unlisted components are included: `unlisted` hides a
 * component from the grid and the scroll feed, not from the web — its
 * `/ui/<slug>` page is public, linkable and installable.
 */
const sitemap = async () => {
  const components = await getAllComponents();

  return buildSitemapEntries(
    components.map((component) => ({ addedAt: component.addedAt, slug: component.slug })),
  );
};

export default sitemap;
