import type { Graph } from "schema-dts";

import { serializeJsonLd } from "#/lib/agent/structured-data.ts";

/**
 * Emits a schema.org graph as `application/ld+json`. The serializer escapes
 * `<`, so nothing in the graph can close the script tag early.
 */
export const JsonLd = ({ node }: { node: Graph }) => (
  <script
    type="application/ld+json"
    // oxlint-disable-next-line react/no-danger -- JSON-LD is data in a script tag, the form Next's JSON-LD guide gives; serializeJsonLd escapes every "<"
    dangerouslySetInnerHTML={{ __html: serializeJsonLd(node) }}
  />
);
