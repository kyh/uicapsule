import { agentFailSession } from "@repo/service/agent-build/agent-build";
import { defineHook } from "eve/hooks";

import { sessionEndedError, turnEndedError } from "../lib/unfinished-build.ts";

const failUnfinished = async (sessionId: string, error: string, code: string | undefined) => {
  try {
    if (await agentFailSession(sessionId, error)) {
      console.warn("[unfinished-build] failed the build", { code, error, sessionId });
    }
  } catch (error_) {
    console.error("[unfinished-build] could not fail the build", { error: error_, sessionId });
  }
};

/**
 * Fails a reference build its session left `building`, the moment the turn settles or the session
 * ends, rather than when `failStranded` times it out a day later. A build the agent already
 * finished, and a session with no build (an issue's), are left alone.
 */
export default defineHook({
  events: {
    async "turn.settled"(event, ctx) {
      await failUnfinished(
        ctx.session.id,
        turnEndedError(event.data.outcome),
        event.data.error?.code,
      );
    },
    async "session.ended"(event, ctx) {
      await failUnfinished(
        ctx.session.id,
        sessionEndedError(event.data.outcome),
        event.data.error?.code,
      );
    },
  },
});
