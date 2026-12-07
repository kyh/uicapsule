import assert from "node:assert/strict";
import { test } from "node:test";

import { fetchPublic, isPublicAddress, linkMedia, parseLinkPreview } from "./link-preview.ts";

const publicLookup = async () => await Promise.resolve([{ address: "93.184.216.34" }]);

test("only public addresses pass", () => {
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "0.0.0.0",
    "not an ip",
  ]) {
    assert.equal(isPublicAddress(address), false, address);
  }

  for (const address of ["93.184.216.34", "2606:4700::6810:84e5", "::ffff:8.8.8.8"]) {
    assert.equal(isPublicAddress(address), true, address);
  }
});

test("a link to a private address or another scheme is refused before any request", async () => {
  const sent: string[] = [];

  const options = {
    send: async (...[input]: Parameters<typeof fetch>) => {
      sent.push(input instanceof Request ? input.url : input.toString());

      return await Promise.resolve(new Response("x"));
    },
  };

  await assert.rejects(
    fetchPublic("http://169.254.169.254/latest", { accept: "*/*", limit: 10 }, options),
    /public site/u,
  );
  await assert.rejects(
    fetchPublic(
      "https://intranet.example",
      { accept: "*/*", limit: 10 },
      { ...options, lookup: async () => await Promise.resolve([{ address: "10.0.0.5" }]) },
    ),
    /public site/u,
  );
  await assert.rejects(
    fetchPublic("file:///etc/passwd", { accept: "*/*", limit: 10 }, options),
    /http and https/u,
  );
  assert.deepEqual(sent, []);
});

test("every redirect hop is checked, and bodies past the limit are refused", async () => {
  const options = {
    lookup: publicLookup,
    send: async (...[input]: Parameters<typeof fetch>) => {
      const url = input instanceof Request ? input.url : input.toString();

      return await Promise.resolve(
        url === "https://example.com/start"
          ? new Response(null, { headers: { location: "http://127.0.0.1/admin" }, status: 302 })
          : new Response("0123456789", { headers: { "content-type": "text/html" } }),
      );
    },
  };

  await assert.rejects(
    fetchPublic("https://example.com/start", { accept: "*/*", limit: 100 }, options),
    /public site/u,
  );
  await assert.rejects(
    fetchPublic("https://example.com/page", { accept: "*/*", limit: 5 }, options),
    /too large/u,
  );

  const page = await fetchPublic(
    "https://example.com/page",
    { accept: "*/*", limit: 100 },
    options,
  );

  assert.equal(page.body.toString(), "0123456789");
  assert.equal(page.contentType, "text/html");
});

test("a page's meta tags give its title, note, author and media", () => {
  const preview = parseLinkPreview(
    `<html><head><title>Ignored</title>
      <meta property="og:title" content="Ana (@ana) on X">
      <meta content="A picker that snaps &amp; springs" property="og:description" />
      <meta property="og:image" content="/media/shot.png">
      <meta property="og:video" content="https://video.example.com/clip.mp4?tag=1">
    </head></html>`,
    new URL("https://x.com/ana/status/1"),
  );

  assert.deepEqual(preview, {
    author: { name: "Ana", url: "https://x.com/ana" },
    description: "A picker that snaps & springs",
    image: "https://x.com/media/shot.png",
    title: "Ana (@ana) on X",
    url: "https://x.com/ana/status/1",
    video: "https://video.example.com/clip.mp4?tag=1",
  });

  const plain = parseLinkPreview(
    `<title>Card stack &#8212; Studio</title><meta name="author" content="Studio Lin"><meta name="twitter:creator" content="@lin">`,
    new URL("https://studio.example/work"),
  );

  assert.equal(plain.title, "Card stack — Studio");
  assert.deepEqual(plain.author, { name: "Studio Lin", url: "https://x.com/lin" });
  assert.equal(plain.image, null);
  assert.equal(plain.video, null);
});

test("a link's media skips avatars and files of the wrong type", async () => {
  const options = {
    lookup: publicLookup,
    send: async (...[input]: Parameters<typeof fetch>) => {
      const url = input instanceof Request ? input.url : input.toString();

      return await Promise.resolve(
        url.endsWith(".png")
          ? new Response("png-bytes", { headers: { "content-type": "image/png" } })
          : new Response("<html>", { headers: { "content-type": "text/html" } }),
      );
    },
  };

  const media = await linkMedia(
    {
      author: null,
      description: "",
      image: "https://cdn.example.com/shot.png",
      title: "",
      url: "https://example.com",
      video: "https://cdn.example.com/not-a-video.mp4",
    },
    options,
  );

  assert.equal(media?.name, "link.png");
  assert.equal(media?.contentType, "image/png");

  assert.equal(
    await linkMedia(
      {
        author: null,
        description: "",
        image: "https://pbs.twimg.com/profile_images/1/a.png",
        title: "",
        url: "https://x.com",
        video: null,
      },
      options,
    ),
    null,
  );
});
