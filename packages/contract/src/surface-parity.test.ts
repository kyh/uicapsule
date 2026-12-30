import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { contract } from "./index.ts";
import { callsIn, parityProblems } from "./surface-parity.ts";

const everything = Object.entries(contract).flatMap(([feature, procedures]) =>
  Object.keys(procedures).map((name) => `${feature}.${name}`),
);

const without = (left: string) => everything.filter((name) => name !== left);

const NONE = { extras: {}, gaps: {} };

const REASON = "A reason long enough to read.";

describe("parityProblems", () => {
  test("says nothing of a surface that offers the whole contract", () => {
    assert.deepEqual(parityProblems(NONE, everything), []);
  });

  test("names a procedure the surface lacks, until a gap says why", () => {
    assert.deepEqual(parityProblems(NONE, without("reference.create")), [
      "reference.create is in the contract and not here. Add it, or give the reason in gaps.",
    ]);

    const explained = { extras: {}, gaps: { "reference.create": REASON } };

    assert.deepEqual(parityProblems(explained, without("reference.create")), []);
  });

  test("names what the surface does alone, until an extra says why", () => {
    const offered = [...everything, "reference.archive"];

    assert.deepEqual(parityProblems(NONE, offered), [
      "reference.archive is here and not in the contract. Declare a procedure for it, or give the reason in extras.",
    ]);
    assert.deepEqual(
      parityProblems({ extras: { "reference.archive": REASON }, gaps: {} }, offered),
      [],
    );
  });

  test("names an exception that no longer holds", () => {
    const stale = { extras: { "reference.archive": REASON }, gaps: { "reference.create": REASON } };

    assert.deepEqual(parityProblems(stale, everything), [
      "reference.create is here now. Remove it from gaps.",
      "reference.archive is no longer here. Remove it from extras.",
    ]);
  });

  test("names an exception that gives no reason", () => {
    const blank = { extras: {}, gaps: { "reference.create": "todo" } };

    assert.deepEqual(parityProblems(blank, without("reference.create")), [
      "reference.create needs a real reason.",
    ]);
  });
});

test("callsIn finds what source code calls, and not the cache keys it builds", () => {
  const source = `
    useQuery(orpc.reference.list.queryOptions({ input }));
    useMutation(orpc.reference.build.mutationOptions());
    queryClient.invalidateQueries({ queryKey: orpc.reference.key() });
    await client.reference.saveLink({ url });
    await clientFor(serviceUrl).user.me();
    await saveReference({ files }, { client });
    await authClient.deleteUser();
    await fetch("/api/search", { method: "POST" });
    await fetch(\`/api/references/\${slug}\`);
  `;

  assert.deepEqual(callsIn(source).toSorted(), [
    "authClient.deleteUser",
    "fetch /api/references/*",
    "fetch /api/search",
    "reference.build",
    "reference.create",
    "reference.list",
    "reference.prepare",
    "reference.saveLink",
    "user.me",
  ]);
});
