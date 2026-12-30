import { isDevelopment } from "./env.ts";

const url = isDevelopment ? "http://localhost:3000" : "https://www.uicapsule.com";

interface StoreListings {
  chatgpt?: string;
  chromeWebStore: string;
  claude?: string;
}

const listings: StoreListings = {
  chatgpt: "https://chatgpt.com/plugins/plugin_asdk_app_6b0bda13d2a88191af88b717a7207be7",
  chromeWebStore:
    "https://chromewebstore.google.com/detail/uicapsule/gnmicdmjhhjjpfjmfliegaeondebgick",
  claude: "https://claude.ai/plugins/id/plugin_01NToPeFEcPGRCfHkktMTgqP",
};

export const siteConfig = {
  author: {
    name: "Kaiyu Hsu",
    url: "https://kyh.io",
  },
  /** One sentence on what this is, for metadata. The headline is `tagline`. */
  description:
    "What an AI agent needs to build well-designed UI: skills that teach it the words, and working components and saved references to build from.",
  /** Published contact address — the same one the shadcn registry ships as its `author`. */
  email: "uicapsule@kyh.io",
  /** Store listings. One left unset isn't linked anywhere; set it once its listing is live. */
  listings,
  name: "UICapsule",
  repository: "https://github.com/kyh/uicapsule",
  /** Profiles that resolve to the same entity, for `Organization.sameAs`. */
  sameAs: ["https://github.com/kyh/uicapsule", "https://x.com/kaiyuhsu"],
  shortName: "UICapsule",
  tagline: "Give your agent an eye for design",
  twitter: "@kaiyuhsu",
  url,
};
