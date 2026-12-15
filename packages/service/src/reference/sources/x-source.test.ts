import assert from "node:assert/strict";
import { test } from "node:test";

import { syndicationToken, xSource } from "./x-source.ts";

const lookup = async () => await Promise.resolve([{ address: "93.184.216.34" }]);

const urlOf = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

const syndicationPost = {
  created_at: "2026-12-01T10:00:00.000Z",
  display_text_range: [0, 67],
  entities: { urls: [{ expanded_url: "https://ana.design/dial", url: "https://t.co/abc" }] },
  id_str: "1866000000000000001",
  mediaDetails: [
    {
      media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/still.jpg",
      original_info: { height: 1080, width: 1920 },
      type: "video",
      url: "https://t.co/media",
      video_info: {
        variants: [
          { content_type: "application/x-mpegURL", url: "https://video.twimg.com/pl/a.m3u8" },
          { bitrate: 256_000, content_type: "video/mp4", url: "https://video.twimg.com/270.mp4" },
          {
            bitrate: 10_368_000,
            content_type: "video/mp4",
            url: "https://video.twimg.com/1080.mp4",
          },
          { bitrate: 2_176_000, content_type: "video/mp4", url: "https://video.twimg.com/720.mp4" },
        ],
      },
    },
  ],
  text: "A dial that snaps &amp; springs https://t.co/abc https://t.co/media",
  user: { name: "Ana", screen_name: "ana" },
};

test("links to a post match on every host that mirrors X, and nothing else does", () => {
  for (const link of [
    "https://x.com/ana/status/1866000000000000001",
    "https://twitter.com/ana/status/1866000000000000001?s=20",
    "https://mobile.twitter.com/ana/status/1866000000000000001/video/1",
    "https://x.com/i/web/status/1866000000000000001",
    "https://fxtwitter.com/ana/status/1866000000000000001",
  ]) {
    assert.ok(xSource.matches(new URL(link)), link);
  }

  for (const link of [
    "https://x.com/ana",
    "https://example.com/ana/status/1866000000000000001",
    "https://x.com.evil.example/ana/status/1",
  ]) {
    assert.ok(!xSource.matches(new URL(link)), link);
  }
});

test("the embed token is the id's derived base-36 digits", () => {
  assert.match(syndicationToken("1866000000000000001"), /^[\da-z]+$/u);
  assert.notEqual(syndicationToken("1"), syndicationToken("1866000000000000001"));
});

test("a post reads from the embed endpoint: shown text, expanded links, mp4s sharpest first", async () => {
  const asked: string[] = [];

  const post = await xSource.read(new URL("https://twitter.com/ana/status/1866000000000000001"), {
    lookup,
    send: async (input) => {
      asked.push(urlOf(input));

      return await Promise.resolve(Response.json(syndicationPost));
    },
  });

  assert.equal(asked.length, 1);
  assert.match(asked[0] ?? "", /^https:\/\/cdn\.syndication\.twimg\.com\/tweet-result\?id=1866/u);
  assert.deepEqual(post, {
    author: { name: "Ana", url: "https://x.com/ana" },
    media: [
      {
        height: 1080,
        kind: "video",
        poster: "https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/still.jpg",
        sources: [
          "https://video.twimg.com/1080.mp4",
          "https://video.twimg.com/720.mp4",
          "https://video.twimg.com/270.mp4",
        ],
        width: 1920,
      },
    ],
    source: "x",
    text: "A dial that snaps & springs https://ana.design/dial",
    title: "A dial that snaps & springs https://ana.design/dial",
    url: "https://x.com/ana/status/1866000000000000001",
  });
});

test("FxTwitter stands in when the embed endpoint fails, and a quote lends its media", async () => {
  const post = await xSource.read(new URL("https://x.com/kai/status/1866000000000000002"), {
    lookup,
    send: async (input) =>
      await Promise.resolve(
        urlOf(input).startsWith("https://api.fxtwitter.com/status/1866000000000000002")
          ? Response.json({
              tweet: {
                author: { name: "Kai", screen_name: "kai" },
                id: "1866000000000000002",
                quote: {
                  media: {
                    all: [{ type: "photo", url: "https://pbs.twimg.com/media/shot.jpg?name=orig" }],
                  },
                },
                text: "Want this ",
              },
            })
          : new Response("Not found", { status: 404 }),
      ),
  });

  assert.equal(post.text, "Want this");
  assert.deepEqual(post.media, [
    {
      height: null,
      kind: "image",
      poster: null,
      sources: [
        "https://pbs.twimg.com/media/shot.jpg?name=orig",
        "https://pbs.twimg.com/media/shot.jpg?name=large",
      ],
      width: null,
    },
  ]);
});

test("a post that neither endpoint can read throws", async () => {
  await assert.rejects(
    xSource.read(new URL("https://x.com/gone/status/1"), {
      lookup,
      send: async () => await Promise.resolve(new Response("{}", { status: 404 })),
    }),
  );
});
