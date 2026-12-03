import { defaultGitHubAuth, githubChannel } from "eve/channels/github";

import {
  buildIssueMessage,
  isOwnerMention,
  isReadyLabel,
  READY_LABEL,
} from "../lib/github-trigger.ts";

export default githubChannel({
  onComment: (ctx, comment) =>
    isOwnerMention({
      body: comment.body,
      botName: process.env.GITHUB_APP_SLUG,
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
});
