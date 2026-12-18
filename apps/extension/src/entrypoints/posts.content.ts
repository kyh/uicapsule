import { postsMessageSchema } from "#/lib/messages.ts";
import { mountPosts } from "#/lib/posts/mount.tsx";

const INSTALLED = "data-uicapsule-posts";

export default defineContentScript({
  main: () => {
    if (document.documentElement.hasAttribute(INSTALLED)) {
      return;
    }

    document.documentElement.setAttribute(INSTALLED, "");

    const posts = mountPosts();

    browser.runtime.onMessage.addListener((message) => {
      if (postsMessageSchema.safeParse(message).success) {
        posts.pick();
      }
    });
  },
  matches: ["https://x.com/*", "https://twitter.com/*", "https://*.pinterest.com/*"],
  runAt: "document_idle",
});
