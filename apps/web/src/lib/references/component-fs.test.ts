import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const fixture = await mkdtemp(path.join(tmpdir(), "uicapsule-references-"));
const referencesRoot = path.join(fixture, "references");
const webRoot = path.join(fixture, "apps", "web");

const packageSource = JSON.stringify({
  dependencies: { "lucide-react": "catalog:", motion: "13", react: "catalog:", "react-dom": "19" },
  devDependencies: { "@types/react": "19", "@types/react-dom": "19", sass: "1", typescript: "7" },
  peerDependencies: { "date-fns": "4", motion: "13", react: "19" },
});

const sourceFiles = [
  { code: "export const value = 1;", path: "/nested/a.ts" },
  { code: ".example { color: red; }", path: "/nested/z.css" },
  { code: packageSource, path: "/package.json" },
  { code: "export default function Preview() { return null; }", path: "/preview.tsx" },
  { code: "Example component", path: "/README.md" },
];

const tags = ["effects"];

const fixtureFiles: [string, string][] = [
  [
    "local/meta.json",
    JSON.stringify({ addedAt: "2026-01-01", description: "Local.", name: "Local", tags }),
  ],
  ...sourceFiles.map<[string, string]>((file) => [`local${file.path}`, file.code]),
  ["local/node_modules/dep/index.ts", "ignored"],
  ["local/dist/index.js", "ignored"],
  ["local/.cache/source.ts", "ignored"],
  ["local/.turbo/source.ts", "ignored"],
  ["local/package-lock.json", "ignored"],
  ["local/pnpm-lock.yaml", "ignored"],
  ["local/cover.png", "ignored"],
  [
    "remote/meta.json",
    JSON.stringify({
      addedAt: "2026-01-02",
      description: "Remote.",
      iframeUrl: "https://covid-19.kyh.io",
      name: "Remote",
      sourceUrl: "https://example.com/source",
      tags,
      type: "remote",
    }),
  ],
  ["broken-json/meta.json", "{"],
  ["bad-metadata/meta.json", JSON.stringify({ name: 42 })],
  ["bad-metadata/preview.tsx", "export default function Preview() {}"],
  [
    "untagged/meta.json",
    JSON.stringify({ addedAt: "2026-01-01", description: "Untagged.", name: "Untagged", tags: [] }),
  ],
  ["untagged/preview.tsx", "export default function Preview() {}"],
  [
    "missing-preview/meta.json",
    JSON.stringify({
      addedAt: "2026-01-01",
      description: "Missing.",
      name: "Missing preview",
      tags,
    }),
  ],
  [
    ".hidden/meta.json",
    JSON.stringify({ addedAt: "2026-01-01", description: "Hidden.", name: "Hidden", tags }),
  ],
  [".hidden/preview.tsx", "export default function Preview() {}"],
];

await mkdir(webRoot, { recursive: true });

await Promise.all(
  fixtureFiles.map(async ([relativePath, source]) => {
    const target = path.join(referencesRoot, relativePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, source);
  }),
);

after(async () => {
  await rm(fixture, { force: true, recursive: true });
});

const previousCwd = process.cwd();

process.chdir(webRoot);

const {
  readComponentIndex,
  readComponentBySlug,
  readSourceFiles,
  buildForwardedItem,
  buildShadcnRegistryItem,
} = await import("./component-fs.ts");

process.chdir(previousCwd);

test("indexes loadable metadata without reading component source", async () => {
  const sourcePath = path.join(referencesRoot, "local", "nested", "a.ts");
  await chmod(sourcePath, 0);

  try {
    assert.deepEqual(await readComponentIndex(), [
      {
        addedAt: "2026-01-02",
        description: "Remote.",
        iframeUrl: "https://covid-19.kyh.io",
        name: "Remote",
        slug: "remote",
        sourceUrl: "https://example.com/source",
        tags,
        type: "remote",
      },
      {
        addedAt: "2026-01-01",
        description: "Local.",
        name: "Local",
        slug: "local",
        tags,
        type: "local",
      },
    ]);
  } finally {
    await chmod(sourcePath, 0o600);
  }
});

test("source and registry downloads preserve consumer files and dependencies", async () => {
  const component = await readComponentBySlug("local");
  assert.ok(component?.type === "local");
  assert.deepEqual(await readSourceFiles(component), sourceFiles);

  const registry = await buildShadcnRegistryItem(component);
  assert.equal(registry.type, "registry:item");
  assert.equal(registry.name, "local");
  assert.equal(registry.title, "Local");
  assert.equal(registry.description, "Local.");
  assert.deepEqual(registry.categories, tags);
  assert.deepEqual(registry.dependencies, ["lucide-react", "motion", "date-fns"]);
  assert.deepEqual(registry.devDependencies, ["sass"]);
  assert.deepEqual(registry.registryDependencies, []);
  assert.deepEqual(
    registry.files.map((file) => file.path),
    sourceFiles.flatMap((file) => (file.path === "/package.json" ? [] : [file.path])),
  );
  assert.deepEqual(
    registry.files.find((file) => file.path === "/nested/a.ts"),
    {
      content: "export const value = 1;",
      path: "/nested/a.ts",
      target: "uicapsule/local/nested/a.ts",
      type: "registry:file",
    },
  );
});

test("a component whose source is its author's says how to install its items, and ships no files", async () => {
  const component = await readComponentBySlug("local");
  assert.ok(component?.type === "local");

  const registry = await buildShadcnRegistryItem({
    ...component,
    upstream: { item: "ui/knob", registries: { ui: "ada/ui" }, url: "https://ada.example/ui" },
  });

  assert.deepEqual(registry.files, []);
  assert.deepEqual(registry.dependencies, []);
  assert.ok("docs" in registry);
  assert.match(registry.docs, /npx shadcn@latest add [^ ]+\/r\/local\/ui\/knob\.json/u);
});

test("a forwarded item depends on its author's, and holds nothing else", async () => {
  const component = await readComponentBySlug("local");
  assert.ok(component?.type === "local");

  const upstream = {
    item: "ui/knob",
    registries: { ui: "ada/ui" },
    url: "https://ada.example/ui",
  };

  const item = buildForwardedItem({ ...component, upstream }, "ui/knob");

  assert.equal(item?.name, "local/ui/knob");
  assert.equal(item?.type, "registry:item");
  assert.deepEqual(item?.registryDependencies, ["ada/ui/knob"]);
  assert.deepEqual(item?.files, []);
  assert.equal(buildForwardedItem({ ...component, upstream }, "other/knob"), null);
  assert.equal(buildForwardedItem(component, "ui/knob"), null);
});

test("slug lookup cannot escape the component index", async () => {
  assert.equal(await readComponentBySlug("../local"), null);
  assert.equal(await readComponentBySlug("local/../../package.json"), null);
  assert.equal(await readComponentBySlug("missing"), null);
});
