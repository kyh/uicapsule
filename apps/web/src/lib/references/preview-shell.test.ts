import { z } from "zod";
import assert from "node:assert/strict";
import { test } from "node:test";

import { PREVIEW_SANDBOX } from "../preview-protocol.ts";
import {
  PREVIEW_DEV_ORIGIN,
  previewShellHeaders,
  renderPreviewShell,
  renderComponentShell,
} from "./preview-shell.ts";

const importMapSchema = z.object({ imports: z.record(z.string(), z.string()) });

test("the preview document is sandboxed by its own header", () => {
  assert.equal(previewShellHeaders["Content-Security-Policy"], `sandbox ${PREVIEW_SANDBOX}`);
  assert.equal(previewShellHeaders["X-Robots-Tag"], "noindex, nofollow");
});

test("the shell loads the component's own bundle and stylesheet", () => {
  const html = renderPreviewShell({ name: "Pop-up Book", slug: "popup-book" });

  assert.match(html, /<script type="module" src="\/previews\/popup-book\/index\.js"><\/script>/u);
  assert.match(html, /href="\/previews\/popup-book\/index\.css"/u);
  assert.match(html, /<div id="root"/u);
  assert.ok(!html.includes(PREVIEW_DEV_ORIGIN));
});

test("a dev shell boots the preview from the Vite dev server, with React Refresh first", () => {
  const html = renderPreviewShell({ dev: true, name: "Pop-up Book", slug: "popup-book" });

  const scripts = [...html.matchAll(/<script type="module"(?: src="(?<src>[^"]+)")?>/gu)].map(
    (match) => match.groups?.src ?? "inline",
  );

  assert.deepEqual(scripts, [
    "inline",
    `${PREVIEW_DEV_ORIGIN}/@vite/client`,
    `${PREVIEW_DEV_ORIGIN}/@preview/popup-book.js`,
  ]);
  assert.match(html, /__vite_plugin_react_preamble_installed__ = true/u);
  assert.ok(!html.includes("/previews/popup-book"));
});

test("the shell escapes the component name", () => {
  const html = renderPreviewShell({ name: `<img src=x onerror="alert(1)">`, slug: "x" });

  assert.ok(!html.includes("<img"));
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/u);
});

const shell = renderComponentShell({
  entry: "https://blob.example/components/u1/knob/0123456789abcdef",
  name: "Knob",
  shellOrigin: "https://preview.example",
});

const csp = shell.headers["Content-Security-Policy"];

test("a user-published preview boots its Blob bundle through the frame's runtime", () => {
  assert.match(
    shell.body,
    /<meta name="uicapsule-entry" content="https:\/\/blob\.example\/components\/u1\/knob\/0123456789abcdef\/index\.js">/u,
  );
  assert.match(
    shell.body,
    /href="https:\/\/blob\.example\/components\/u1\/knob\/0123456789abcdef\/index\.css"/u,
  );
  assert.match(
    shell.body,
    /<script type="module" src="https:\/\/preview\.example\/previews\/_runtime\/boot\.js">/u,
  );
});

test("a user-published preview's bare imports resolve to the frame's one React", () => {
  const map = /<script type="importmap">(?<map>.*?)<\/script>/u.exec(shell.body)?.groups?.map ?? "";
  const { imports } = importMapSchema.parse(JSON.parse(map));

  assert.equal(imports.react, "https://preview.example/previews/_runtime/react.js");
  assert.equal(
    imports["react/jsx-runtime"],
    "https://preview.example/previews/_runtime/react-jsx-runtime.js",
  );
  assert.equal(
    imports["motion/react"],
    "https://preview.example/previews/_runtime/motion-react.js",
  );
});

test("a user-published preview may only run scripts from the frame and its bundle origin", () => {
  assert.ok(csp.startsWith(`sandbox ${PREVIEW_SANDBOX}; `));
  assert.match(
    csp,
    /script-src https:\/\/preview\.example https:\/\/blob\.example 'sha256-[\w+/]+=*';/u,
  );
  assert.match(csp, /object-src 'none'/u);
  assert.ok(!csp.includes("unsafe"));
});
