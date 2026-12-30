import assert from "node:assert/strict";
import { test } from "node:test";
import type { Capability, SurfaceExceptions } from "@repo/contract/surface-parity";
import { parityProblems } from "@repo/contract/surface-parity";

import { MCP_TOOLS } from "./mcp-tools.ts";

type Tool = (typeof MCP_TOOLS)[keyof typeof MCP_TOOLS][number];

const PROCEDURES_OF: Record<Tool, readonly Capability[]> = {
  build_ui: ["reference.build"],
  delete_ui: ["reference.unpublish", "reference.remove"],
  get_ui_details: ["reference.get"],
  get_ui_upload_urls: ["reference.prepare"],
  publish_ui: [],
  report_issue: [],
  save_ui: ["reference.create", "reference.saveLink"],
  search_ui: ["reference.components", "reference.list", "user.account"],
  update_ui: ["reference.setComponentVisibility", "reference.update"],
};

const ADMIN = "Running the gallery is the owner's job on /admin. No app is allowed it.";

const SECRET =
  "A maker's token is a secret: the person pastes it on /settings, never into an agent's chat.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    publish_ui: "It makes a bundle an agent built and uploaded live. The site builds nothing.",
    report_issue: "It reports a fault of /mcp itself. A person has the contact page.",
  },
  gaps: {
    "admin.archive": ADMIN,
    "admin.components": ADMIN,
    "admin.markReady": ADMIN,
    "admin.requests": ADMIN,
    "reference.preview":
      "It prefills the site's form. save_ui reads the link and fills the blanks.",
    "user.connectSkills": SECRET,
    "user.disconnectSkills": SECRET,
    "user.me": "It is the session's user. An app's token already names its account.",
    "user.revokeApp": "An app acting for the account has no say over which apps may.",
  },
};

test("/mcp does what the contract does, or says why not", () => {
  const offered = Object.values(MCP_TOOLS)
    .flat()
    .flatMap<string>((tool) => (PROCEDURES_OF[tool].length > 0 ? PROCEDURES_OF[tool] : [tool]));

  assert.deepEqual(parityProblems(EXCEPTIONS, offered), []);
});
