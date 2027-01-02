import assert from "node:assert/strict";
import { test } from "node:test";

import { storedBuildsFolder, withStoredFiles } from "./stored-build.ts";

const builtOn = { repository: "author/kit", roots: ["src"] };

test("a stored build sits in the backup of the repository it was built from", () => {
  assert.equal(storedBuildsFolder("grid", builtOn), "upstream/author/kit/.uicapsule-builds/grid");
});

test("a stored build replaces the author's files and none of ours", () => {
  const files = [
    { code: "old", path: "/kit/a.ts" },
    { code: "dropped by the author", path: "/kit/b.ts" },
    { code: "ours", path: "/kit-layer.ts" },
    { code: "ours", path: "/preview.tsx" },
  ];

  const stored = {
    bundle: "",
    files: [
      { code: "new", path: "/kit/a.ts" },
      { code: "added", path: "/kit/c.ts" },
    ],
  };

  assert.deepEqual(
    withStoredFiles(files, builtOn, stored).map(({ code, path }) => `${path} ${code}`),
    ["/kit-layer.ts ours", "/kit/a.ts new", "/kit/c.ts added", "/preview.tsx ours"],
  );
});
