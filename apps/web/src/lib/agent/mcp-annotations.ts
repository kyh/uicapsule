import type { ToolAnnotations } from "@modelcontextprotocol/server";

type Stated = "destructiveHint" | "openWorldHint" | "readOnlyHint";

type ToolHints = ToolAnnotations & Required<Pick<ToolAnnotations, Stated>>;

/**
 * Hints for a tool that changes nothing. Every tool states all three of these: the app directories
 * that list `/mcp` refuse a tool that leaves one out, since MCP's defaults (not read-only,
 * destructive, open world) are a guess about what it does.
 */
export const reads = {
  destructiveHint: false,
  openWorldHint: false,
  readOnlyHint: true,
} satisfies ToolHints;

/** Hints for a tool that only adds to what the account holds: nothing is overwritten, revoked or lost. */
export const writes = {
  destructiveHint: false,
  openWorldHint: false,
  readOnlyHint: false,
} satisfies ToolHints;

/**
 * Hints for a tool that overwrites, deletes or revokes: an edit to a saved field counts, and so does
 * one the user could undo.
 */
export const destroys = {
  destructiveHint: true,
  openWorldHint: false,
  readOnlyHint: false,
} satisfies ToolHints;

/**
 * Spread after `reads`, `writes` or `destroys` on a tool that reaches past the account: it reads a
 * page on the public web, or puts something where anyone with the address can open it, or takes it
 * down again. A tool that stays inside the account or the gallery's own catalog is not open world,
 * wherever that is hosted.
 */
export const openWorld = { openWorldHint: true } satisfies ToolAnnotations;
