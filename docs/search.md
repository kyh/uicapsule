# Component discovery

The web command menu and MCP `search_ui` share gallery retrieval in `apps/web/src/lib/search`. It has two paths:

- **Free** (`search`, `retrieveByEmbedding`): explicit filters, keywords with synonyms and inferred tags, the query's embedding, a screenshot's 8 by 8 color grid and any requested colors, merged by reciprocal rank fusion. No language model runs. The only paid call is the query embedding, about $0.0000002 each, and each server instance caches the last 1,000. `/api/search` uses this path by default.
- **Agent search** (`agentSearch`, `retrieveForAgent`): a GPT-6 Luna rewrite of the query or screenshot, its embedding, weighted score fusion, then a Luna rerank of the top 12. It is metered per client and falls back to embedding search once the allowance is spent. MCP `search_ui` uses this path, and so does `/api/search` when the body carries `mode: "ai"`: the search panel's AI Search button and the home page's prompt box, which the gallery keeps in the URL as `mode=ai`. A response that fell back because the allowance was spent carries `X-Search-Limited: 1`, and the gallery says so beside the filters.

Both search one index, `search_entry`: the featured components, and every component and capture accounts keep. A search finds what is featured or public and, signed in, the viewer's own private references. `SearchScope` says who is looking and can narrow to one `kind` or to their own (`mineOnly`). An entry never says who may see it: the query joins its `reference` row and reads the owner and visibility there, so one made private leaves everyone else's results at once. `resolveResults` (`account-results.ts`) then reads each account result from its own row for that viewer.

Both paths go through `@repo/service/search` and the existing Drizzle client. The web API exposes a smaller result shape. MCP retains installation instructions and links.

## Indexing

Use Node 26. Search uses the same `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` as authentication. The Drizzle schema in `packages/db/src/drizzle-schema-search.ts` has `search_entry` for metadata and vectors (`reference_id` set on an account's entry, null on a featured one), `search_entry_tag` for filters, `search_entry_color` for weighted palettes and `search_entry_preview` for optional reranking thumbnails.

Run these commands from the repository root with a local file database. Indexing downloads public cover stills from the configured Blob origin.

```sh
pnpm bootstrap --yes
pnpm index:search
pnpm dev:web
```

For a release, apply the additive schema through the existing database release process before enabling the new routes. Run `pnpm index:search` from the complete release checkout against the matching Turso database. Run it again whenever content, covers or indexing configuration change. Avoid concurrent syncs to one database. Builds and dev startup do not write to Turso, so a preview build cannot overwrite the shared catalog. Web and MCP reads reflect committed updates without restarting the server.

For each new component, supply metadata and upload the JPEG still alongside the Blob cover, using the same key with a `.jpg` extension. If you replace the bytes under an unchanged key, use the manual rebuild option. Describe motion and gestures in the description. Search uses the still for visual matching, so the description is particularly important for motion. Items without a still remain searchable by text.

The sync validates the catalog and compares hashes stored in Turso. Each hash covers metadata including the cover key, detected source tags, taxonomy, model IDs, preview configuration and feature format version. Bump the version in `build-index.ts` when changing how features are generated. Each batch of up to four changed components and its related rows is written in one transaction. A component that fails to prepare does not discard the rest of its batch: the others are written, and the run exits non-zero naming the failed slugs. Rerun it to resume; earlier writes stay committed. The sync removes obsolete slugs only after every component succeeds. It never edits the `reference` table.

An account's entry is written when it changes: `indexReference` runs after a publish, an edit and a save's workflow run. It embeds the name, note, tags and what the model saw (`visual_description`), and reads a capture's first image once for its colors and layout. It never fails the save. The sync then catches up whatever is missing, changed or written without its embedding (`syncEntries`), and an entry goes with its row by foreign key.

## Automatic indexing

The **Index component search** GitHub Action runs on pushes to `main` that change content, cover keys or indexing code. It validates the catalog, updates changed records and removes deleted components. Runs are serialized and always check out the latest `main`, including retries. Pull requests do not write to Turso.

Before the first run, apply the search schema to the existing Turso database and configure GitHub Actions repository secrets `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `AI_GATEWAY_API_KEY`. Missing credentials fail the job before it writes. Set the repository variable `SEARCH_RERANK_IMAGES` to match the deployed app (defaults to `false`). The workflow never applies schema changes.

For initial setup, configuration changes or recovery, run **Index component search** from GitHub Actions on `main`. Leave the rebuild option unchecked to resume by digest. Check it only to regenerate all descriptions and embeddings, which bills the entire catalog through AI Gateway.

## Browsing

The gallery supports `element`, `pattern`, `style`, `topic`, `interaction`, `motion`, `material`, `platform` and `technique` URL parameters. Any selection within a group matches. Across groups all groups must match. For example, `/?pattern=sliders&interaction=drag&motion=spring&platform=ios` shows draggable iOS sliders with spring motion. Old topic links for drag, iOS and Android still work. The search dialog and MCP require every explicitly selected tag. In free text, matching more inferred tags improves rank. Select swatches on a result to explore its palette.

Authors can add slugs from the shared list, `@repo/contract/reference/shared-tags`, to `meta.json`. The loader also derives tags from names and descriptions. During sync, local source patterns identify gestures, motion and rendering techniques. Only the resulting labels enter the indexing prompt. OpenAI can add controlled tags using the metadata and preview. Component type remains author-defined and technique requires metadata or source evidence. Platform describes the design being emulated. The gallery and search menu fetch extra tags from `/api/search/tags` with a one-minute cache. Without that endpoint the static gallery still supports metadata-based filters.

Captures and published components carry the same tags. The owner's own tags stay as they typed them, and the index adds the shared ones those stand for (`knob` is `sliders`, `sharedTagsOf`) and, for a capture, the ones the model picked when it was saved (`visual_tags`). A capture saved before that has only the first two.

## Querying

Send JSON to `POST /api/search`. For MCP, omit `offset` and pass the other arguments to `search_ui`. Everything is ranked together, by words, meaning, image and color. `installable` narrows to featured components. Agent search sends the top candidates' name, tags and description to the model that ranks them, private ones of the viewer's own included, as the privacy page says. Before the initial sync, the static catalog provides text and tag search.

```json
{
  "query": "a rotary dial that springs into place",
  "tags": ["controls"],
  "colors": ["#2463eb"],
  "installable": true,
  "limit": 12,
  "offset": 0
}
```

All fields are optional. The default page size is 20 and the maximum is 100. Supply `image` as a JPEG, PNG or WebP data URL up to 1 MB and 16 megapixels. Remote URLs are rejected. Search screenshots are processed in memory. Avoid sending sensitive screenshots.

SQL requires every explicit tag and matches installability. The initial rewrite extracts named and hex colors, tag preferences, keywords and synonyms. In agent search, OpenAI refines the description and supplies additional soft tag and palette preferences. Explicit colors override parsed colors. Agent search adds text and visual scores to weighted OKLab palette distances. Embedding search ranks the candidates separately by keywords, embedding, screenshot grid and palette, and scores each by `1/(60 + rank)` summed across those lists, so no signal's scale drowns the others. An exact name or slug match goes first. Palette counts at 0.3 when the query also has words. Without Gateway credentials, image similarity compares an 8 by 8 grid of OKLab samples. Empty searches preserve catalog order.

Turso scores the filtered candidates using native `vector_distance_cos` on 256-dimensional embeddings and `vector_distance_l2` on flattened preview grids. These are exact comparisons. Only the requested page and any required reranking candidates return to the server. Results include a preview and up to five sampled palette colors. The web menu requests embedding-search matches 200 ms after typing pauses. New input aborts the request in flight.

## Vercel AI Gateway

All model calls use [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), through the client `createGateway` builds from a token, the rerank flag and a `fetch`; `gateway.ts` configures the app's from the environment. On Vercel, the app uses the deployment OIDC token when no explicit Gateway key is configured. For GitHub Actions and local semantic search, set the server-only `AI_GATEWAY_API_KEY`.

Both routes are public. `/api/search` and `/api/search/tags` refuse a foreign browser Origin, as `/api/orpc` does. An agent search that would call a language model (a query or a screenshot) spends one of the client's 100 paid searches per hour, counted per account or address, in `anonymous_write` (bucket `search`). Past that it runs embedding search. Set Gateway usage budgets too.

- `AI_GATEWAY_API_KEY` enables GPT-6 Luna via the Responses API for index descriptions and, in agent search, screenshot understanding and query rewriting. The service sends text and resized images with `store: false`. It embeds the resulting text using `text-embedding-3-small` with 256 dimensions. Run `pnpm index:search` with the key set before serving semantic queries. The sync replaces outdated vectors and query scoring ignores incompatible model versions. A sync without credentials builds a local-only index.
- The [Gateway Decisions endpoint](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-decisions) uses `openai/gpt-6-luna-decisions` to score up to 12 candidates before pagination. One request includes the query and candidate metadata. We match answers by name and add a bounded relevance bonus. A refusal, missing score, duplicate answer or timeout preserves the original ranking.
- `SEARCH_RERANK_IMAGES=true` enables visual reranking. Run `pnpm index:search` after changing this flag to refresh the 320 px previews. Decisions receives a shared reference screenshot when supplied and one preview per candidate when available. With this flag off, screenshot understanding during the initial OpenAI rewrite still runs when the key is configured.

Query-time failures fall back to the remaining signals. Verify with `pnpm -F @repo/web test` and `pnpm verify`. The search tests use isolated in-memory libSQL with the Drizzle schema, generated image fixtures and injected provider responses.
