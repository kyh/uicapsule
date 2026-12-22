import { createHash } from "node:crypto";
import { assetUrl } from "../assets.ts";
import { coverStillKey } from "../content/content-schema.ts";
import { discoveryTags, deriveAdditionalTags, sourceTags } from "../content/discovery-tags.ts";
import { catalogSearch } from "@repo/service/search";
import { discoverySlugs } from "../content/content-categories.ts";
import { readContentIndex, readSourceFiles } from "../content/content-fs.ts";
import { rebuildsSearch } from "../server/env.ts";
import { gateway } from "./gateway.ts";
import { embeddingModel, visionModel } from "./providers.ts";
import { describeImage } from "./visual.ts";
import type { ContentComponentSummary } from "../content/content-schema.ts";

const catalog = await readContentIndex();

const components = catalog.map((item) => ({
  ...item,
  tags: discoveryTags(item),
}));

if (!components.length) {
  throw new Error("Refusing to sync an empty component catalog.");
}

const existing = await catalogSearch().digests();

const fetchStill = async (cover: string, method: "GET" | "HEAD") => {
  const response = await fetch(assetUrl(coverStillKey(cover)), {
    method,
    signal: AbortSignal.timeout(20_000),
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to load cover still for ${cover} (HTTP ${response.status})`);
  }

  return response;
};

const loadPreview = async (cover: string) => {
  const response = await fetchStill(cover, "GET");

  return response === null
    ? undefined
    : await describeImage(Buffer.from(await response.arrayBuffer()));
};

const prepare = async (component: ContentComponentSummary) => {
  const signals = component.type === "local" ? sourceTags(await readSourceFiles(component)) : [];

  const stillMissing =
    component.cover !== undefined && (await fetchStill(component.cover, "HEAD")) === null;

  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        "v5",
        discoverySlugs,
        signals,
        component,
        gateway.rerankImages,
        gateway.enabled() ? [embeddingModel, visionModel] : null,
        ...(stillMissing ? ["still-missing"] : []),
      ]),
    )

    .digest("hex");

  if (!rebuildsSearch() && existing.get(component.slug) === digest) {
    return null;
  }

  if (stillMissing) {
    process.stderr.write(`${component.slug}: no cover still, indexed by text only.\n`);
  }

  const preview =
    component.cover === undefined || stillMissing ? undefined : await loadPreview(component.cover);

  const text = [component.name, component.description, ...component.tags, ...signals].join(" ");
  const details = await gateway.analyze(text, preview?.jpeg, "index");

  const description = details
    ? [details.description, ...details.tags, ...details.colors].join(" ")
    : "";

  return {
    additionalTags: deriveAdditionalTags(component.tags, signals, details?.tags ?? []),
    component,
    description,
    digest,
    preview,
    text: [text, description].join(" ").trim(),
  };
};

let updated = 0;
const failed: string[] = [];

const syncBatch: (i: number) => Promise<void> = async (i) => {
  if (i >= components.length) {
    return;
  }

  const slice = components.slice(i, i + 4);
  const settled = await Promise.allSettled(slice.map(prepare));

  const changed = settled.flatMap((result, position) => {
    if (result.status === "fulfilled") {
      return result.value === null ? [] : [result.value];
    }

    const slug = slice[position]?.slug ?? "unknown";
    failed.push(slug);
    process.stderr.write(`${slug}: ${String(result.reason)}\n`);

    return [];
  });

  if (!changed.length) {
    await syncBatch(i + 4);

    return;
  }

  const vectors = await gateway.embed(changed.map((item) => item.text));
  await catalogSearch().write(
    changed.map(({ additionalTags, component, digest, preview, description }, position) => ({
      additionalTags,
      colors: preview?.colors,
      component,
      description,
      digest,
      embedding: vectors[position],
      embeddingModel: vectors[position] ? embeddingModel : undefined,
      jpeg: gateway.rerankImages ? preview?.jpeg : undefined,
      visual: preview?.visual,
    })),
  );
  updated += changed.length;
  await syncBatch(i + 4);
};

await syncBatch(0);

if (failed.length) {
  process.stderr.write(
    `Turso search: ${updated} updated; failed ${failed.join(", ")}. Rerun to retry them; nothing was pruned.\n`,
  );
  process.exit(1);
}

const live = new Set(components.map((c) => c.slug));
const stale = [...existing.keys()].filter((slug) => !live.has(slug));

const prune: (i: number) => Promise<void> = async (i) => {
  if (i >= stale.length) {
    return;
  }

  await catalogSearch().remove(stale.slice(i, i + 100));
  await prune(i + 100);
};

await prune(0);

process.stdout.write(
  `Turso search: ${components.length} components, ${updated} updated, ${stale.length} removed.\n`,
);
