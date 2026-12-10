import assert from "node:assert/strict";
import { test } from "node:test";

import { readTweet, syndicationToken, tweetFiles, tweetId } from "./tweet.ts";
import type { Tweet } from "./tweet.ts";

const lookup = async () => await Promise.resolve([{ address: "93.184.216.34" }]);

const urlOf = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

const video = (bytes: number) =>
  new Response("v".repeat(bytes), {
    headers: { "content-length": String(bytes), "content-type": "video/mp4" },
  });

const jpeg = () => new Response("jpeg-bytes", { headers: { "content-type": "image/jpeg" } });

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

test("links to a post name its id, on every host that mirrors X", () => {
  for (const link of [
    "https://x.com/ana/status/1866000000000000001",
    "https://twitter.com/ana/status/1866000000000000001?s=20",
    "https://mobile.twitter.com/ana/status/1866000000000000001/video/1",
    "https://x.com/i/web/status/1866000000000000001",
    "https://fxtwitter.com/ana/status/1866000000000000001",
  ]) {
    assert.equal(tweetId(link), "1866000000000000001", link);
  }

  for (const link of [
    "https://x.com/ana",
    "https://example.com/ana/status/1866000000000000001",
    "https://x.com.evil.example/ana/status/1",
    "not a url",
  ]) {
    assert.equal(tweetId(link), null, link);
  }
});

test("the embed token is the id's derived base-36 digits", () => {
  assert.match(syndicationToken("1866000000000000001"), /^[\da-z]+$/u);
  assert.notEqual(syndicationToken("1"), syndicationToken("1866000000000000001"));
});

test("a post reads from the embed endpoint: shown text, expanded links, mp4s sharpest first", async () => {
  const asked: string[] = [];

  const tweet = await readTweet("https://twitter.com/ana/status/1866000000000000001", {
    lookup,
    send: async (input) => {
      asked.push(urlOf(input));

      return await Promise.resolve(Response.json(syndicationPost));
    },
  });

  assert.equal(asked.length, 1);
  assert.match(asked[0] ?? "", /^https:\/\/cdn\.syndication\.twimg\.com\/tweet-result\?id=1866/u);
  assert.deepEqual(tweet, {
    author: { handle: "ana", name: "Ana", url: "https://x.com/ana" },
    createdAt: "2026-12-01T10:00:00.000Z",
    id: "1866000000000000001",
    media: [
      {
        height: 1080,
        poster: "https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/still.jpg",
        sources: [
          "https://video.twimg.com/1080.mp4",
          "https://video.twimg.com/720.mp4",
          "https://video.twimg.com/270.mp4",
        ],
        type: "video",
        width: 1920,
      },
    ],
    text: "A dial that snaps & springs https://ana.design/dial",
    url: "https://x.com/ana/status/1866000000000000001",
  });
});

test("FxTwitter stands in when the embed endpoint fails, and a quote lends its media", async () => {
  const tweet = await readTweet("https://x.com/kai/status/1866000000000000002", {
    lookup,
    send: async (input) => {
      const url = urlOf(input);

      return await Promise.resolve(
        url.startsWith("https://api.fxtwitter.com/status/1866000000000000002")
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
      );
    },
  });

  assert.equal(tweet.text, "Want this");
  assert.deepEqual(tweet.media, [
    {
      height: null,
      poster: null,
      sources: [
        "https://pbs.twimg.com/media/shot.jpg?name=orig",
        "https://pbs.twimg.com/media/shot.jpg?name=large",
      ],
      type: "photo",
      width: null,
    },
  ]);
});

test("a post that neither source can read throws", async () => {
  await assert.rejects(
    readTweet("https://x.com/gone/status/1", {
      lookup,
      send: async () => await Promise.resolve(new Response("{}", { status: 404 })),
    }),
  );
  await assert.rejects(readTweet("https://example.com/post/1"), /isn't a link to an X post/u);
});

const videoPost = (count: number) =>
  ({
    author: null,
    createdAt: null,
    id: "1",
    media: Array.from({ length: count }, (_, index) => ({
      height: null,
      poster: `https://pbs.twimg.com/still-${index + 1}.jpg`,
      sources: [
        `https://video.twimg.com/${index + 1}-big.mp4`,
        `https://video.twimg.com/${index + 1}-small.mp4`,
      ],
      type: "video" as const,
      width: null,
    })),
    text: "",
    url: "https://x.com/i/status/1",
  }) satisfies Tweet;

test("a post's videos keep their sharpest rendition that fits, with a still first", async () => {
  const asked: string[] = [];

  const files = await tweetFiles(videoPost(1), 1000, {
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
      { contentType: "image/jpeg", name: "tweet-1-poster.jpg" },
      { contentType: "video/mp4", name: "tweet-1.mp4" },
    ],
  );
  assert.equal(files[1]?.body.byteLength, 800);
  assert.ok(asked.includes("https://video.twimg.com/1-big.mp4"));
});

test("a video with no rendition that fits keeps its poster, and photos skip the still", async () => {
  const files = await tweetFiles(
    {
      ...videoPost(1),
      media: [
        ...videoPost(1).media,
        {
          height: null,
          poster: null,
          sources: ["https://pbs.twimg.com/media/a.jpg?name=orig"],
          type: "photo",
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
    ["tweet-1.jpg", "tweet-2.jpg"],
  );
});
