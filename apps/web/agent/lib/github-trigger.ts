import { z } from "zod";

/** The one repository the UICapsule agent works in. */
export const AGENT_REPOSITORY = "kyh/uicapsule";

/** GitHub user id of `kyh`, the only account whose labels and mentions start or steer a build. */
export const OWNER_ID = 4_271_679;

/** The triage label that accepts an issue, and with it starts the build. */
export const READY_LABEL = "ready";

const BUILDING_LABEL = "building";

const issueLabelsSchema = z.object({ labels: z.array(z.object({ name: z.string() })) });

const workflowRunSchema = z.object({
  actor: z.object({ login: z.string() }),
  event: z.string(),
  html_url: z.string(),
  id: z.number(),
  name: z.string(),
});

interface Actor {
  readonly repository: string;
  readonly senderId: number;
}

const isOwnerInRepository = ({ repository, senderId }: Actor) =>
  senderId === OWNER_ID && repository.toLowerCase() === AGENT_REPOSITORY;

/**
 * True only when the owner labelled an issue in this repository and it now carries `ready` but not
 * yet `building`. The hook sees the issue, not which label the event added, so two labels applied
 * together both pass; they share the issue's one session, so the second only steers the first.
 */
export const isReadyLabel = (
  input: Actor & { readonly action: string; readonly issue: unknown },
) => {
  if (input.action !== "labeled" || !isOwnerInRepository(input)) {
    return false;
  }

  const parsed = issueLabelsSchema.safeParse(input.issue);

  if (!parsed.success) {
    return false;
  }

  const names = new Set(parsed.data.labels.map((label) => label.name));

  return names.has(READY_LABEL) && !names.has(BUILDING_LABEL);
};

/** True only when the owner names the bot in a comment in this repository. */
export const isOwnerMention = (
  input: Actor & { readonly body: string; readonly botName: string | undefined },
) =>
  input.botName !== undefined &&
  input.botName !== "" &&
  isOwnerInRepository(input) &&
  input.body.toLowerCase().includes(`@${input.botName.toLowerCase()}`);

/**
 * The failed `pull_request` workflow run the builder should fix, or null. Only a run on a pull
 * request whose head the App itself pushed counts, so the builder never takes over a pull request
 * of the owner's, nor one the owner pushed to after it.
 */
export const builderCiFailure = (input: {
  readonly action: string;
  readonly botName: string | undefined;
  readonly conclusion: string | null;
  readonly pullRequests: readonly number[];
  readonly raw: unknown;
  readonly repository: string;
}) => {
  const [pullRequest] = input.pullRequests;

  if (
    input.action !== "completed" ||
    input.conclusion !== "failure" ||
    input.botName === undefined ||
    input.botName === "" ||
    pullRequest === undefined ||
    input.repository.toLowerCase() !== AGENT_REPOSITORY
  ) {
    return null;
  }

  const parsed = workflowRunSchema.safeParse(input.raw);

  if (
    !parsed.success ||
    parsed.data.event !== "pull_request" ||
    parsed.data.actor.login.toLowerCase() !== `${input.botName.toLowerCase()}[bot]`
  ) {
    return null;
  }

  return { name: parsed.data.name, pullRequest, runId: parsed.data.id, url: parsed.data.html_url };
};

/** The message that opens a fix turn on the builder's pull request for one failed run. */
export const buildCiFailureMessage = (failure: NonNullable<ReturnType<typeof builderCiFailure>>) =>
  `CI failed on your pull request #${failure.pullRequest}: the \`${failure.name}\` run ${failure.url}. Fix it.`;

/** The message that opens a build session for one issue. */
export const buildIssueMessage = (issueNumber: number) =>
  `Issue #${issueNumber} in ${AGENT_REPOSITORY} was labelled \`${READY_LABEL}\` by its owner. Build it.`;
