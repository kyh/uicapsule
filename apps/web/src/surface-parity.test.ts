import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { callsIn, parityProblems } from "@repo/contract/surface-parity";

const SIGNING_IN = "How a person signs in here. Each surface has its own way to.";
const CONSENT = "Letting an app in is the person's answer on the site, never an app's own.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    "authClient.deleteUser": "Deleting an account is the person's alone, never an app's.",
    "authClient.emailOtp.sendVerificationOtp": SIGNING_IN,
    "authClient.oauth2.consent": CONSENT,
    "authClient.oauth2.publicClient": CONSENT,
    "authClient.signIn.emailOtp": SIGNING_IN,
    "authClient.signIn.social": SIGNING_IN,
    "authClient.signOut": SIGNING_IN,
    "authClient.updateUser": "It claims the username. On /mcp get_ui_upload_urls claims it.",
    "authClient.useSession": SIGNING_IN,
    "fetch /api/references/*": "A gallery component's source. On /mcp get_ui_details returns it.",
    "fetch /api/references/*/agent":
      "A build's steps as they stream. On /mcp get_ui_details gives the build's status.",
    "fetch /api/search": "Search takes the gallery @repo/service can't import. /mcp has search_ui.",
    "fetch /api/search/tags": "The filter bar's tags. On /mcp search_ui's own input lists them.",
  },
  gaps: {
    "user.me": "The site reads the same user from better-auth's session.",
  },
};

const files = await readdir(import.meta.dirname, { recursive: true });

const sources = await Promise.all(
  files.flatMap((file) =>
    /(?<!\.test)\.tsx?$/u.test(file)
      ? [readFile(path.join(import.meta.dirname, file), "utf-8")]
      : [],
  ),
);

test("the site does what the contract does, or says why not", () => {
  assert.deepEqual(parityProblems(EXCEPTIONS, sources.flatMap(callsIn)), []);
});
