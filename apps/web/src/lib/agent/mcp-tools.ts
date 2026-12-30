/**
 * Every tool `/mcp` lists, grouped the way an app directory shows them: the ones that open a view,
 * the ones that only read, and the ones that write or delete. The install page and its Markdown
 * read this; `account-tools.test.ts` and `check:agent-endpoints` hold it to what the server lists,
 * so a renamed or added tool fails there until it is named here.
 */
export const MCP_TOOLS = {
  interactive: ["search_ui"],
  readOnly: ["get_ui_details"],
  write: [
    "build_ui",
    "delete_ui",
    "get_ui_upload_urls",
    "publish_ui",
    "report_issue",
    "save_ui",
    "update_ui",
  ],
} as const satisfies Record<string, readonly string[]>;

/** The gallery's own tools, which need no account: the search and the details of what it finds. */
export const MCP_GALLERY_TOOLS = ["search_ui", "get_ui_details"] as const;

/** Every tool that needs no account: the gallery's two, and reporting a problem with the server. */
export const MCP_OPEN_TOOLS = [...MCP_GALLERY_TOOLS, "report_issue"] as const;

/**
 * The tools copy and the install page's demos name, by the job each does, so a rename is made
 * here once.
 */
export const mcpTool = {
  /** Reads one result, component or reference: all its metadata and its source or captures. */
  details: "get_ui_details",
  /** Makes an uploaded bundle the live version of a component. */
  publish: "publish_ui",
  /** Files a problem with the server itself as a public GitHub issue. */
  report: "report_issue",
  /** Searches the gallery and, signed in, the user's own; opens a view where the host renders MCP Apps. */
  search: "search_ui",
  /** Reserves a bundle, then hands out one signed upload URL per file of it. */
  uploads: "get_ui_upload_urls",
} as const;
