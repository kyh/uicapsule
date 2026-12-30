import type { NextConfig } from "next";

import { withEve } from "eve/next";
import { withWorkflow } from "workflow/next";

import { isProduction, publicAssetsUrl, publicPreviewUrl } from "./src/lib/env.ts";
import { siteConfig } from "./src/lib/site-config.ts";

type ImageConfig = NonNullable<NextConfig["images"]>;

type RemotePatterns = NonNullable<ImageConfig["remotePatterns"]>;

const ASSETS_URL = publicAssetsUrl();
const PREVIEW_URL = publicPreviewUrl();

const previewHostRedirects = () => {
  if (PREVIEW_URL === undefined) {
    return [];
  }

  const { hostname } = new URL(PREVIEW_URL);

  return [
    {
      destination: `${siteConfig.url}/:path*`,
      has: [{ type: "host" as const, value: hostname }],
      permanent: false,
      source: "/:path((?!preview-frame/|previews/|_next/).*)",
    },
  ];
};

const renamedComponents = [
  { from: "rubber-hose-ui", to: "finkelman-ui" },
  { from: "sakuga-vfx", to: "finkelman-ui" },
  { from: "spinner-pixel-grid", to: "loaders" },
] as const;

const renamedComponentsRedirects = () =>
  renamedComponents.flatMap(({ from, to }) => [
    { destination: `/ui/${to}`, permanent: true, source: `/ui/${from}` },
    { destination: `/r/${to}.json`, permanent: true, source: `/r/${from}.json` },
  ]);

const contentRedirects = [
  { destination: "/api/references/:slug", permanent: true, source: "/api/content/:slug" },
];

const authRedirects = [{ destination: "/auth/login", permanent: true, source: "/auth/register" }];

const getRemotePatterns = () => {
  const remotePatterns: RemotePatterns = [];

  if (ASSETS_URL !== undefined) {
    const { hostname } = new URL(ASSETS_URL);

    remotePatterns.push({
      hostname,
      protocol: "https",
    });
  }

  if (!isProduction) {
    remotePatterns.push(
      {
        hostname: "127.0.0.1",
        protocol: "http",
      },
      {
        hostname: "localhost",
        protocol: "http",
      },
    );
  }

  return remotePatterns;
};

// WARNING: frame-ancestors stays the only CSP directive: a strict script-src needs per-request nonces, which cacheComponents' prerendered shells cannot carry.
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
];

// WARNING: preview frames are framed by the site and send their own sandbox policy, and a Permissions-Policy here would switch off the camera and clipboard some previews use.
const FRAMED_BY_NOBODY = "/((?!preview-frame/|previews/).*)";

const transpilePackages = [
  "@repo/contract",
  "@repo/db",
  "@repo/mcp-app",
  "@repo/service",
  "@repo/ui",
];

export const nextConfig: NextConfig = {
  /** next dev rewrites AGENTS.md/CLAUDE.md when it detects an agent; we own those files */
  agentRules: false,
  cacheComponents: true,
  /** cover/PR recordings capture cold navigations; the badge can't be stripped in time */
  devIndicators: false,
  /** previews run on an opaque origin, so their module scripts and chunks are CORS fetches */
  headers: () => [
    { headers: SECURITY_HEADERS, source: FRAMED_BY_NOBODY },
    {
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      source: "/previews/:path*",
    },
    {
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      source: "/previews/:dir(chunks|assets)/:file*",
    },
  ],
  experimental: {
    globalNotFound: true,
  },
  images: {
    remotePatterns: getRemotePatterns(),
  },
  /** a default <Link> prefetches only the route's shared App Shell; gallery cards opt into more on intent */
  partialPrefetching: true,
  redirects: async () =>
    await Promise.resolve([
      ...authRedirects,
      ...contentRedirects,
      ...previewHostRedirects(),
      ...renamedComponentsRedirects(),
    ]),
  /** a native addon Turbopack can't place in a chunk */
  serverExternalPackages: ["@napi-rs/webcodecs"],
  transpilePackages,
};

export default withEve(withWorkflow(nextConfig));
