import { agentFailSession, agentSessionReference } from "@repo/service/agent-build/agent-build";
import { defineHook } from "eve/hooks";

import { MATERIAL_MARKER, writeReferenceMaterial } from "../lib/reference-material.ts";

const attempt = async <T>(step: string, run: () => Promise<T>) => {
  try {
    return { ok: true as const, value: await run() };
  } catch (error) {
    console.error(`[reference-material] ${step} failed`, error);

    return { ok: false as const };
  }
};

const LOAD_FAILED = "The reference could not be loaded into the agent's sandbox. Try again.";

const BUILD_ENDED = "This session's build has ended, or its reference was deleted.";

/**
 * Before a reference session's first model call, fills its sandbox with everything saved with the
 * reference: `reference/reference.md` (the brief), `reference.json`, the element's HTML and spec,
 * and every screenshot and recording under `reference/files/`. The agent works from those files;
 * there is no tool to read the reference, so when the lookup, the sandbox open or the write fails,
 * the build is failed and the session ends before any model call. A lookup that fails ends only a
 * session that had a build to fail. A session whose build already ended (its start was reported
 * failed, say) or whose reference was deleted ends too: nothing it builds could be kept. Sessions
 * that build no reference (issues, pull requests) and sandboxes that already hold the material are
 * left alone.
 */
export default defineHook({
  events: {
    async "turn.started"(_event, ctx) {
      const sessionId = ctx.session.id;

      const fail = async () => {
        const failed = await attempt(
          "failure record",
          async () => await agentFailSession(sessionId, LOAD_FAILED),
        );

        return failed.ok && failed.value;
      };

      const lookup = await attempt("lookup", async () => await agentSessionReference(sessionId));

      if (!lookup.ok) {
        if (await fail()) {
          ctx.end(LOAD_FAILED);
        }

        return;
      }

      if (lookup.value.state === "unbound") {
        return;
      }

      if (lookup.value.state === "ended") {
        ctx.end(BUILD_ENDED);
        await fail();

        return;
      }

      const { material } = lookup.value;

      const opened = await attempt("sandbox open", async () => await ctx.getSandbox());

      if (!opened.ok) {
        ctx.end(LOAD_FAILED);
        await fail();

        return;
      }

      const sandbox = opened.value;

      const marker = await attempt(
        "marker check",
        async () => await sandbox.readTextFile({ path: MATERIAL_MARKER }),
      );

      if (!marker.ok || marker.value !== null) {
        return;
      }

      const written = await attempt(
        "write",
        async () => await writeReferenceMaterial(sandbox, material),
      );

      if (written.ok) {
        console.info("[reference-material] wrote", { sessionId, ...written.value });

        return;
      }

      ctx.end(LOAD_FAILED);
      await fail();
    },
  },
});
