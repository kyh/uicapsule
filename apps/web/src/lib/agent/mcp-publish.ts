import {
  BUNDLE_MAX_FILE_BYTES,
  BUNDLE_SHARED_MODULES,
} from "@repo/contract/reference/component-schema";

import { siteConfig } from "../site-config.ts";

const megabytes = (bytes: number) => `${bytes / 1024 / 1024}MB`;

/** The note every publishing tool's description opens with. */
export const SIGN_IN_NOTE = "Needs sign-in: the first call asks the user to sign in.";

/** What the MCP server tells a client about publishing, after what it says about the gallery. */
export const publishInstructions = [
  `Its publishing tools put the user's own React components on their ${siteConfig.name} account, where each one becomes a reference with a sandboxed live preview at /u/<username>/<slug>. Only these need an account: the first call to one makes the client ask the user to sign in, and everything else works without one. Use them only when the user asks to publish. The user's code never enters ${siteConfig.name}'s repository; you bundle it here and upload the bundle.`,
  'Publishing goes through get_ui_upload_urls with for "component". Called with the slug, it returns an upload id, its assetBase and the bundling rules. Bundle the component by those rules into one directory, then call it again with the upload id and every file: it returns one signed URL and a curl command per file; run every command from that directory. publish_ui then points the slug at that upload, and the preview is live at once.',
  "An upload never changes once published: to change a component, start a new one. A new component is private: update_ui with visibility makes it public, on the user's profile and in everyone's search. search_ui with mineOnly: true lists the account's own references with each one's visibility, and delete_ui takes one down and deletes its files.",
].join(" ");

/** The bundle contract a published bundle must follow, with an esbuild command that meets it. */
export const bundleRules = (assetBase: string) => ({
  command: [
    "npx esbuild@0.28 <entry>.tsx --bundle --format=esm --jsx=automatic --minify",
    "--outfile=dist/index.js",
    ...BUNDLE_SHARED_MODULES.filter((name) => !name.includes("/")).map(
      (name) => `--external:${name}`,
    ),
    `--define:process.env.NODE_ENV='"production"'`,
    `--public-path=${assetBase}`,
    "--loader:.png=file --loader:.svg=file --loader:.woff2=file --asset-names=assets/[hash]",
    "&& touch dist/index.css",
  ].join(" "),
  rules: [
    "dist/index.js is an ES module whose default export is the React component to preview. The frame renders it with no props, centred in an empty page, so give it its own demo content.",
    `Leave exactly these imports external; the frame supplies one shared copy of each, React 19: ${BUNDLE_SHARED_MODULES.join(", ")}. Bundle every other dependency in.`,
    "Build for production with the automatic JSX runtime. The frame has no Node globals, so define process.env.NODE_ENV.",
    "dist/source/ holds the component's source laid out like a uicapsule component package: its component files, a preview.tsx whose default export renders it with no props (and an optional controls export), and a package.json naming its dependencies. dist/source/preview.tsx is required. dist/index.css holds every style the component needs (compile Tailwind into it if you use it). It may be empty, but it must exist. The frame already loads Tailwind's preflight and the site's theme tokens, and toggles a light or dark class on <html>.",
    `Any other file (code-split chunks, images, fonts) may sit beside them in up to four folders. The bundle must load them by absolute URL under assetBase, so set the bundler's public path to ${assetBase}. File and folder names may use only letters, digits, dots, dashes and underscores, so name emitted files by content hash rather than by source file name.`,
    `Each file is at most ${megabytes(BUNDLE_MAX_FILE_BYTES)}. Scripts run only from the frame's own host and the files' storage host, with no cookies or storage, so the component cannot fetch code from anywhere else.`,
  ],
});

/** The shell command that uploads one file to its signed URL. */
export const uploadCommand = ({
  contentType,
  path,
  url,
}: {
  contentType: string;
  path: string;
  url: string;
}) => `curl -fsS -X PUT -H 'content-type: ${contentType}' --data-binary @'${path}' '${url}'`;
