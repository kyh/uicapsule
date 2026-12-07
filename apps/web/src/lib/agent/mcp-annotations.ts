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

/** Hints for a tool that adds to or edits what the account holds, and loses nothing. */
export const writes = {
  destructiveHint: false,
  openWorldHint: false,
  readOnlyHint: false,
} satisfies ToolHints;

/** Hints for a tool that replaces or deletes something that can't be brought back. */
export const destroys = {
  destructiveHint: true,
  openWorldHint: false,
  readOnlyHint: false,
} satisfies ToolHints;
