import type { MetadataRoute } from "next";

import { siteConfig } from "#/lib/site-config.ts";

const icon = (size: number, purpose: "any" | "maskable") => ({
  purpose,
  sizes: `${size}x${size}`,
  src: `/favicon/web-app-manifest-${size}x${size}.png`,
  type: "image/png",
});

const manifest = () =>
  ({
    background_color: "#121212",
    categories: ["design", "developer", "productivity"],
    description: siteConfig.description,
    display: "standalone",
    icons: [icon(192, "any"), icon(512, "any"), icon(192, "maskable"), icon(512, "maskable")],
    id: "/",
    name: siteConfig.name,
    scope: "/",
    share_target: {
      action: "/share",
      method: "GET",
      params: { text: "text", title: "title", url: "url" },
    },
    short_name: siteConfig.shortName,
    shortcuts: [{ name: "Request a component", short_name: "Request", url: "/request" }],
    start_url: "/",
    theme_color: "#121212",
  }) satisfies MetadataRoute.Manifest;

export default manifest;
