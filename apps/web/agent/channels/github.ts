import { defaultGitHubAuth, githubChannel } from "eve/channels/github";

import { isOwnerMention } from "../lib/owner-mention";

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
  onIssue: () => null,
});
