/** A value as it reads after a trip through JSON: every `Date` becomes its ISO string. */
export type AgentJson<T> = T extends Date
  ? string
  : T extends readonly (infer Item)[]
    ? AgentJson<Item>[]
    : T extends object
      ? { [Key in keyof T]: AgentJson<T[Key]> }
      : T;

/**
 * What an agent tool may return. eve refuses a tool result that isn't plain JSON (a `Date`, a class
 * instance) with a `ToolOutputSerializationError`, and the agent never sees the result: service
 * views carry `Date`s for the RPC API, so every agent surface passes its result through here.
 */
// oxlint-disable-next-line landmines/no-explicit-return-types, typescript/no-unsafe-return, unicorn/prefer-structured-clone -- the JSON trip is the point: it turns each Date into a string, which only the declared type can say
export const agentJson = <T>(value: T): AgentJson<T> => JSON.parse(JSON.stringify(value));
