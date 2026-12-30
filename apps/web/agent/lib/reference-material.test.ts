import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { z } from "zod";

import type { ReferenceMaterial } from "./reference-material.ts";
import {
  MATERIAL_MARKER,
  materialTextFiles,
  referenceBrief,
  writeReferenceMaterial,
} from "./reference-material.ts";

const addressSchema = z.object({ port: z.number() });

const reference = (base: string) => ({
  author: { name: "Ada", url: "https://x.com/ada" },
  builds: [],
  createdAt: "2026-12-15T00:00:00.000Z",
  description: "A dock that swells toward the cursor.",
  files: [
    { contentType: "image/png", name: "shot.png", url: `${base}/shot.png` },
    { contentType: "video/mp4", name: "take.mp4", url: `${base}/missing.mp4` },
  ],
  id: "a".repeat(16),
  links: ["https://example.com/dock"],
  name: "Dock",
  post: {
    author: { name: "Ada", url: "https://x.com/ada" },
    media: [{ kind: "video" as const, poster: null, sources: [`${base}/take.mp4`] }],
    meta: {},
    publishedAt: null,
    site: "x",
    text: "The dock from my side project.",
    title: "",
    url: "https://x.com/ada/status/1",
  },
  source: {
    html: '<nav class="dock"></nav>',
    selector: "nav.dock",
    spec: null,
    url: "https://example.com/",
  },
  status: "ready" as const,
  tags: ["dock", "hover"],
  visibility: "private" as const,
  visualDescription: "Icons on a glass shelf.",
  visualTags: ["glass"],
});

const material = (base: string, target: "account" | "repository" = "account") =>
  (target === "repository"
    ? { buildId: "build-1", owner: null, reference: reference(base), target }
    : {
        buildId: "build-1",
        owner: { username: "kai" },
        reference: reference(base),
        target,
      }) satisfies ReferenceMaterial;

describe("referenceBrief", () => {
  test("names where the build goes, every field and every file", () => {
    const brief = referenceBrief(material("https://blob.test"), ["take.mp4"]);

    assert.match(brief, /^# Dock\n/u);
    assert.match(brief, /`account`: publish it, private, into kai's account/u);
    assert.match(brief, /referenceId `a{16}`/u);
    assert.match(brief, /A dock that swells toward the cursor\./u);
    assert.match(brief, /## What it shows\n\nIcons on a glass shelf\./u);
    assert.match(brief, /dock, hover/u);
    assert.match(brief, /Ada \(https:\/\/x\.com\/ada\)/u);
    assert.match(brief, /Picked element: `nav\.dock`/u);
    assert.match(brief, /Post: https:\/\/x\.com\/ada\/status\/1/u);
    assert.match(brief, /The dock from my side project\./u);
    assert.match(brief, /`element\.html`/u);
    assert.doesNotMatch(brief, /spec\.json/u);
    assert.match(brief, /`files\/shot\.png` \(image\/png\)\n/u);
    assert.match(brief, /`files\/take\.mp4` \(video\/mp4\): could not be downloaded/u);
  });

  test("sends a repository build to a pull request", () => {
    assert.match(
      referenceBrief(material("https://blob.test", "repository")),
      /`repository`: .*report-pull-request/u,
    );
  });
});

describe("materialTextFiles", () => {
  test("writes the brief and the element's HTML, and reference.json last", () => {
    const files = materialTextFiles(material("https://blob.test"));

    assert.deepEqual(
      files.map((file) => file.path),
      ["reference/reference.md", "reference/element.html", MATERIAL_MARKER],
    );
    assert.match(files.at(-1)?.content ?? "", /"name": "Dock"/u);
  });
});

describe("writeReferenceMaterial", () => {
  test("streams each file into the sandbox and names the ones that failed", async () => {
    const server = createServer((request, response) => {
      if (request.url === "/shot.png") {
        response.end("png-bytes");
      } else {
        response.statusCode = 404;
        response.end();
      }
    });

    await once(server.listen(0, "127.0.0.1"), "listening");

    const { port } = addressSchema.parse(server.address());
    const root = await mkdtemp(path.join(tmpdir(), "reference-material-"));

    const order: string[] = [];

    const sandbox = {
      async writeFile({
        content,
        path: file,
      }: {
        content: ReadableStream<Uint8Array>;
        path: string;
      }) {
        await mkdir(path.dirname(path.join(root, file)), { recursive: true });
        await writeFile(
          path.join(root, file),
          new Uint8Array(await new Response(content).arrayBuffer()),
        );
        order.push(file);
      },
      async writeTextFile({ content, path: file }: { content: string; path: string }) {
        await mkdir(path.dirname(path.join(root, file)), { recursive: true });
        await writeFile(path.join(root, file), content);
        order.push(file);
      },
    };

    const read = async (file: string) => await readFile(path.join(root, file), "utf-8");

    try {
      const result = await writeReferenceMaterial(sandbox, material(`http://127.0.0.1:${port}`));

      assert.deepEqual(result, { failed: ["take.mp4"], files: 2 });
      assert.equal(await read("reference/files/shot.png"), "png-bytes");
      await assert.rejects(read("reference/files/take.mp4"), { code: "ENOENT" });
      assert.match(await read("reference/reference.md"), /take\.mp4.*could not be downloaded/u);
      assert.equal(order.at(-1), MATERIAL_MARKER);
    } finally {
      server.close();
      await rm(root, { force: true, recursive: true });
    }
  });
});
