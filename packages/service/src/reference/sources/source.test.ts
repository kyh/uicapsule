import assert from "node:assert/strict";
import { test } from "node:test";

import { readLink, sourceFor } from "./read-link.ts";
import { mediaFiles } from "./source.ts";
import type { SourcePost } from "./source.ts";

const lookup = async () => await Promise.resolve([{ address: "93.184.216.34" }]);

const urlOf = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

const video = (bytes: number) =>
  new Response("v".repeat(bytes), {
    headers: { "content-length": String(bytes), "content-type": "video/mp4" },
  });

const jpeg = () => new Response("jpeg-bytes", { headers: { "content-type": "image/jpeg" } });

const videoPost = (count: number) =>
  ({
    author: null,
    media: Array.from({ length: count }, (_, index) => ({
      height: null,
      kind: "video" as const,
      poster: `https://cdn.example.com/still-${index + 1}.jpg`,
      sources: [
        `https://cdn.example.com/${index + 1}-big.mp4`,
        `https://cdn.example.com/${index + 1}-small.mp4`,
      ],
      width: null,
    })),
    source: "test",
    text: "",
    title: "",
    url: "https://example.com/post/1",
  }) satisfies SourcePost;

test("links go to their site's source, anything else to the page reader", () => {
  assert.equal(sourceFor("https://x.com/ana/status/1")?.name, "x");
  assert.equal(sourceFor("https://dribbble.com/shots/1")?.name, "page");
  assert.equal(sourceFor("not a link"), null);
});

test("a site's source that fails falls back to the page's own tags", async () => {
  const post = await readLink("https://x.com/gone/status/1", {
    lookup,
    send: async (input) =>
      await Promise.resolve(
        urlOf(input).startsWith("https://x.com/")
          ? new Response(
              `<title>x</title><meta property="og:title" content="Gone (@gone) on X"><meta property="og:image" content="https://pbs.twimg.com/media/a.jpg">`,
              { headers: { "content-type": "text/html" } },
            )
          : new Response("{}", { status: 404 }),
      ),
  });

  assert.equal(post.source, "page");
  assert.deepEqual(post.author, { name: "Gone", url: "https://x.com/gone" });
  assert.deepEqual(post.media[0]?.sources, ["https://pbs.twimg.com/media/a.jpg"]);
});

test("a post's videos keep their sharpest rendition that fits, with a still first", async () => {
  const asked: string[] = [];

  const files = await mediaFiles(videoPost(1), 1000, {
    lookup,
    send: async (input) => {
      const url = urlOf(input);

      asked.push(url);

      return await Promise.resolve(
        url.endsWith(".jpg") ? jpeg() : video(url.includes("big") ? 5000 : 800),
      );
    },
  });

  assert.deepEqual(
    files.map(({ contentType, name }) => ({ contentType, name })),
    [
      { contentType: "image/jpeg", name: "media-1-poster.jpg" },
      { contentType: "video/mp4", name: "media-1.mp4" },
    ],
  );
  const body = files[1]?.body;

  assert.equal(Buffer.isBuffer(body) ? body.byteLength : -1, 800);
  assert.ok(asked.includes("https://cdn.example.com/1-big.mp4"));
});

test("a video with no rendition that fits keeps its still, and images skip the extra still", async () => {
  const files = await mediaFiles(
    {
      ...videoPost(1),
      media: [
        ...videoPost(1).media,
        {
          height: null,
          kind: "image",
          poster: null,
          sources: ["https://cdn.example.com/a.jpg?name=orig"],
          width: null,
        },
      ],
    },
    100,
    {
      lookup,
      send: async (input) =>
        await Promise.resolve(urlOf(input).endsWith(".mp4") ? video(5000) : jpeg()),
    },
  );

  assert.deepEqual(
    files.map(({ name }) => name),
    ["media-1.jpg", "media-2.jpg"],
  );
});

test("with no size cap, a video streams at its sharpest rendition and its still is read whole", async () => {
  const files = await mediaFiles(videoPost(1), null, {
    lookup,
    send: async (input) =>
      await Promise.resolve(urlOf(input).endsWith(".jpg") ? jpeg() : video(50_000)),
  });

  const [still, clip] = files;

  assert.equal(still?.name, "media-1-poster.jpg");
  assert.ok(Buffer.isBuffer(still.body));
  assert.equal(clip?.name, "media-1.mp4");
  assert.ok(clip.body instanceof ReadableStream);

  const streamed = Buffer.from(await new Response(clip.body).arrayBuffer());

  assert.equal(streamed.byteLength, 50_000);
});

const abortable = (bytes: number, signal: AbortSignal | null | undefined) => {
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      signal?.addEventListener("abort", () => {
        controller.error(signal.reason);
      });
    },
    pull: (controller) => {
      controller.enqueue(new Uint8Array(bytes));
      controller.close();
    },
  });

  return new Response(body, { headers: { "content-type": "video/mp4" } });
};

test("a streamed video's time limit starts when it is read, not when it opened", async () => {
  const deadlines: { controller: AbortController; ms: number }[] = [];

  const deadline = (ms: number) => {
    const controller = new AbortController();
    deadlines.push({ controller, ms });

    return controller.signal;
  };

  const files = await mediaFiles(
    { media: videoPost(1).media.map((media) => ({ ...media, poster: null })) },
    null,
    {
      deadline,
      lookup,
      send: async (_, init) => await Promise.resolve(abortable(500, init?.signal)),
      streamTimeoutMs: 20_000,
    },
  );

  const [clip] = files;

  assert.deepEqual(
    deadlines.map(({ ms }) => ms),
    [60_000],
    "only the opening deadline runs before the first read",
  );

  for (const { controller } of deadlines) {
    controller.abort();
  }

  assert.ok(clip?.body instanceof ReadableStream);

  const streamed = Buffer.from(await new Response(clip.body).arrayBuffer());

  assert.equal(streamed.byteLength, 500);
  assert.deepEqual(
    deadlines.map(({ ms }) => ms),
    [60_000, 20_000],
  );
});

const stalled = (signal: AbortSignal | null | undefined) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start: (controller) => {
        signal?.addEventListener("abort", () => {
          controller.error(signal.reason);
        });
      },
    }),
    { headers: { "content-type": "video/mp4" } },
  );

test("a streamed video that runs past its time limit errors its stream", async () => {
  const expired = new AbortController();
  expired.abort();

  const files = await mediaFiles(
    { media: videoPost(1).media.map((media) => ({ ...media, poster: null })) },
    null,
    {
      deadline: (ms) => (ms === 20_000 ? expired.signal : new AbortController().signal),
      lookup,
      send: async (_, init) => await Promise.resolve(stalled(init?.signal)),
      streamTimeoutMs: 20_000,
    },
  );

  const [clip] = files;
  assert.ok(clip?.body instanceof ReadableStream);

  await assert.rejects(new Response(clip.body).arrayBuffer(), /took too long to copy/u);
});

const image = (bytes: number) =>
  new Response("i".repeat(bytes), {
    headers: { "content-length": String(bytes), "content-type": "image/png" },
  });

test("images read whole share one memory budget, and one that no longer fits is left out", async () => {
  const sizes = [40, 40, 30, 10];

  const files = await mediaFiles(
    {
      media: sizes.map((_, index) => ({
        height: null,
        kind: "image" as const,
        poster: null,
        sources: [`https://cdn.example.com/${index}.png`],
        width: null,
      })),
    },
    null,
    {
      lookup,
      memoryBytes: 100,
      send: async (input) =>
        await Promise.resolve(
          image(sizes[Number(/(?<index>\d)\.png$/u.exec(urlOf(input))?.groups?.index)] ?? 0),
        ),
    },
  );

  assert.deepEqual(
    files.map(({ name }) => name),
    ["media-1.png", "media-2.png", "media-4.png"],
  );
});

const page = (meta: string) => ({
  lookup,
  send: async () =>
    await Promise.resolve(new Response(meta, { headers: { "content-type": "text/html" } })),
});

test("a page shows its video with its image as the still, and never an avatar", async () => {
  const withVideo = await readLink(
    "https://example.com/shot",
    page(
      `<meta property="og:video" content="https://cdn.example.com/a.mp4"><meta property="og:image" content="https://cdn.example.com/a.jpg">`,
    ),
  );

  assert.deepEqual(withVideo.media, [
    {
      height: null,
      kind: "video",
      poster: "https://cdn.example.com/a.jpg",
      sources: ["https://cdn.example.com/a.mp4"],
      width: null,
    },
  ]);

  const avatar = await readLink(
    "https://example.com/profile",
    page(`<meta property="og:image" content="https://pbs.twimg.com/profile_images/1/a.png">`),
  );

  assert.deepEqual(avatar.media, []);
});

test("a streamed video passes over a rendition that says it is over the byte cap", async () => {
  const files = await mediaFiles(videoPost(1), null, {
    lookup,
    send: async (input) => {
      const url = urlOf(input);

      return await Promise.resolve(
        url.endsWith(".jpg") ? jpeg() : video(url.includes("big") ? 5000 : 800),
      );
    },
    streamMaxBytes: 1000,
  });

  const clip = files.find((file) => file.name === "media-1.mp4");

  assert.ok(clip?.body instanceof ReadableStream);
  const streamed = await new Response(clip.body).arrayBuffer();

  assert.equal(streamed.byteLength, 800);
});
