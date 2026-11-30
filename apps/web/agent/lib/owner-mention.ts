/** The one repository the UICapsule agent works in. */
export const AGENT_REPOSITORY = "kyh/uicapsule";

/** GitHub user id of `kyh`, the only account whose mentions steer the agent. */
export const OWNER_ID = 4_271_679;

/** True only when the owner names the bot in a comment in this repository. */
export const isOwnerMention = (input: {
  readonly body: string;
  readonly botName: string | undefined;
  readonly repository: string;
  readonly senderId: number;
}) =>
  input.botName !== undefined &&
  input.botName !== "" &&
  input.senderId === OWNER_ID &&
  input.repository.toLowerCase() === AGENT_REPOSITORY &&
  input.body.toLowerCase().includes(`@${input.botName.toLowerCase()}`);
