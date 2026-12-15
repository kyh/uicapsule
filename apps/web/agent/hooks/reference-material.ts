import { agentSessionReference } from "@repo/service/build/agent-build";
import { defineHook } from "eve/hooks";

import { MATERIAL_MARKER, writeReferenceMaterial } from "../lib/reference-material.ts";

/**
 * Before a reference session's first model call, fills its sandbox with everything saved with the
 * reference: `reference/reference.md` (the brief), `reference.json`, the element's HTML and spec,
 * and every screenshot and recording under `reference/files/`. The agent works from those files;
 * there is no tool to read the reference. Sessions that build no reference (issues, pull requests)
 * and sandboxes that already hold the material are left alone.
 */
export default defineHook({
  events: {
    async "turn.started"(_event, ctx) {
      const material = await agentSessionReference(ctx.session.id);

      if (!material) {
        return;
      }

      const sandbox = await ctx.getSandbox();

      if ((await sandbox.readTextFile({ path: MATERIAL_MARKER })) !== null) {
        return;
      }

      const written = await writeReferenceMaterial(sandbox, material);
      console.info("[reference-material] wrote", { sessionId: ctx.session.id, ...written });
    },
  },
});
