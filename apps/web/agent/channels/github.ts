import { defaultGitHubAuth, githubChannel } from "eve/channels/github";

import { githubAppSlug } from "../lib/env.ts";
import {
  buildCiFailureMessage,
  buildIssueMessage,
  builderCiFailure,
  isOwnerMention,
  isReadyLabel,
  READY_LABEL,
} from "../lib/github-trigger.ts";

export default githubChannel({
  onComment: (ctx, comment) =>
    isOwnerMention({
      body: comment.body,
      botName: githubAppSlug(),
      repository: ctx.repository.fullName,
      senderId: ctx.sender.id,
    })
      ? { auth: defaultGitHubAuth(ctx) }
      : null,
  onIssue: (ctx, issue) =>
    isReadyLabel({
      action: issue.action,
      issue: issue.raw,
      repository: ctx.repository.fullName,
      senderId: ctx.sender.id,
    })
      ? {
          auth: defaultGitHubAuth(ctx),
          context: [buildIssueMessage(issue.issueNumber)],
          title: `Build #${issue.issueNumber} (${READY_LABEL})`,
        }
      : null,
  onWorkflowRun: (ctx, run) => {
    const failure = builderCiFailure({
      action: run.action,
      botName: githubAppSlug(),
      conclusion: run.conclusion,
      pullRequests: run.pullRequests,
      raw: run.raw,
      repository: ctx.repository.fullName,
    });

    return failure === null
      ? null
      : {
          auth: defaultGitHubAuth(ctx),
          context: [buildCiFailureMessage(failure)],
          title: `Fix CI on #${failure.pullRequest}`,
        };
  },
});
