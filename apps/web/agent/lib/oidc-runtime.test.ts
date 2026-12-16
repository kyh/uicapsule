import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

test("Eve can load both OIDC helpers from its generated module directory", () => {
  const runtime = createRequire(
    new URL("../../node_modules/.cache/eve/authored-modules/runtime.mjs", import.meta.url),
  );

  assert.doesNotThrow(() => {
    runtime("@vercel/cli-exec");
    runtime("@vercel/cli-config");
  });
});
