import assert from "node:assert/strict";
import { test } from "node:test";

import sharp from "sharp";

import { referenceImageContent } from "./mcp-reference-images.ts";

const png = async (width: number, height: number) =>
  await sharp({
    create: { background: "#f60", channels: 3, height, width },
  })
    .png()
    .toBuffer();

const answer = (files: { contentType: string; url: string }[]) => ({
  content: [{ text: "{}", type: "text" }],
  structuredContent: { files, id: "0123456789abcdef", kind: "reference" },
});

test("a reference's screenshots come back as image blocks, a tall one in tiles", async () => {
  const square = await png(200, 200);
  const tall = await png(100, 400);

  const served = new Map([
    ["https://assets.example.com/a.png", square],
    ["https://assets.example.com/tall.png", tall],
  ]);

  const request = async (url: string) => {
    const body = served.get(url);

    return await Promise.resolve(
      body ? new Response(new Uint8Array(body)) : new Response(null, { status: 404 }),
    );
  };

  const blocks = await referenceImageContent(
    answer([
      { contentType: "image/png", url: "https://assets.example.com/a.png" },
      { contentType: "video/mp4", url: "https://assets.example.com/clip.mp4" },
      { contentType: "image/png", url: "https://assets.example.com/missing.png" },
      { contentType: "image/png", url: "https://assets.example.com/tall.png" },
    ]),
    request,
  );

  assert.equal(blocks.length, 4);
  assert.ok(blocks.every((block) => block.type === "image" && block.mimeType === "image/webp"));

  const sizes = await Promise.all(
    blocks.map(async (block) => await sharp(Buffer.from(block.data, "base64")).metadata()),
  );

  assert.deepEqual(
    sizes.map(({ height, width }) => [width, height]),
    [
      [200, 200],
      [100, 150],
      [100, 150],
      [100, 100],
    ],
  );
});

test("an answer without files adds nothing", async () => {
  assert.deepEqual(await referenceImageContent({}), []);
});

test("a component's answer adds nothing, even with image files", async () => {
  const component = {
    structuredContent: {
      files: [{ contentType: "image/png", url: "https://assets.example.com/a.png" }],
      kind: "component",
    },
  };

  assert.deepEqual(
    await referenceImageContent(component, async () => await Promise.reject(new Error("fetched"))),
    [],
  );
});
