import { siteConfig } from "../site-config.ts";

import type { ContentComponentSummary, Upstream } from "./content-schema.ts";

/** Where a component is installed from when that is its author's registry, not ours. */
export const upstreamOf = (component: ContentComponentSummary) =>
  component.type === "local" ? (component.upstream ?? null) : null;

/** The author's site, as a link names it. */
export const upstreamHost = ({ url }: Upstream) => new URL(url).hostname.replace(/^www\./u, "");

const ITEM_PATH = /^(?<registry>[a-z0-9-]+)\/(?<item>[\w-][\w.-]*(?:\/[\w-][\w.-]*)*)$/u;

/**
 * What `<registry>/<item>` under `/r/<slug>/` names at its author: the registry as `meta.json`
 * writes it, and the item's name there. Null when the component forwards to no such registry.
 */
export const upstreamItem = (registries: Record<string, string>, path: string) => {
  const { item, registry = "" } = ITEM_PATH.exec(path)?.groups ?? {};
  const address = new Map(Object.entries(registries)).get(registry);

  return address === undefined || item === undefined ? null : { address, item };
};

/** An author's item as `shadcn add` takes it, from any kind of registry the CLI reads. */
export const shadcnAddress = ({ address, item }: { address: string; item: string }) =>
  address.includes("{name}") ? address.replace("{name}", item) : `${address}/${item}`;

/** Our shadcn command for one upstream item, `<registry>/<item>`, which `/r` forwards. */
export const forwardCommand = (slug: string, path: string) =>
  `npx shadcn@latest add ${siteConfig.url}/r/${slug}/${path}.json`;

/** Our shadcn command that lists one upstream registry's items, each at its address under `/r`. */
export const forwardListCommand = (slug: string, registry: string) =>
  `npx shadcn@latest list ${siteConfig.url}/r/${slug}/${registry}/registry.json`;

/** How to install any upstream item through us, for the CLI, the prompt and MCP alike. */
export const upstreamGuide = (slug: string, upstream: Upstream) =>
  `UICapsule showcases this library and forwards each install to its author's own shadcn registry, one item at a time.
Registries: ${Object.keys(upstream.registries).join(", ")}
List a registry's items: ${forwardListCommand(slug, "<registry>")}
Install one: ${forwardCommand(slug, "<registry>/<item>")}
For example: ${forwardCommand(slug, upstream.item)}
See them all: ${upstream.url}`;
