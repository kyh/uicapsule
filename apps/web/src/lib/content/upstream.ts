import type { ContentComponentSummary, Upstream } from "./content-schema.ts";

/** Where a component is installed from when that is its author's registry, not ours. */
export const upstreamOf = (component: ContentComponentSummary) =>
  component.type === "local" ? (component.upstream ?? null) : null;

/** The author's own shadcn command, for the one item `upstream` names as its example. */
export const upstreamInstallCommand = ({ item }: Upstream) => `npx shadcn@latest add ${item}`;

/** The author's site, as a link names it. */
export const upstreamHost = ({ url }: Upstream) => new URL(url).hostname.replace(/^www\./u, "");

/** How to install any item from the author's registries, for the CLI, the prompt and MCP alike. */
export const upstreamGuide = (upstream: Upstream) =>
  `UICapsule only showcases this one: its source is the author's, installed from their own shadcn registries, one item at a time.
Registries: ${upstream.registries.join(", ")}
List a registry's items: npx shadcn@latest list <registry>
Install one: npx shadcn@latest add <registry>/<item>, such as ${upstreamInstallCommand(upstream)}
See them all: ${upstream.url}`;
