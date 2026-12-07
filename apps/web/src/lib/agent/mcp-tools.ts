/**
 * Every tool `/mcp` lists, grouped the way an app directory shows them: the ones that open a view,
 * the ones that only read, and the ones that write or delete. The install page and its Markdown
 * read this; `account-tools.test.ts` and `check:agent-endpoints` hold it to what the server lists,
 * so a renamed or added tool fails there until it is named here.
 */
export const MCP_TOOLS = {
  interactive: ["search_ui"],
  readOnly: ["get_ui_details"],
  write: ["build_ui", "delete_ui", "get_ui_upload_urls", "publish_ui", "save_ui", "update_ui"],
} as const satisfies Record<string, readonly string[]>;

/** The tools that need no account: the search and the details it opens. */
export const MCP_GALLERY_TOOLS = ["search_ui", "get_ui_details"] as const;

/**
 * The tools copy and the install page's demos name, by the job each does, so a rename is made
 * here once.
 */
export const mcpTool = {
  /** Reads one component or reference: source, dependencies and install command, or screenshots, notes and element spec. */
  details: "get_ui_details",
  /** Finds the user's saved references: search_ui with kind "reference". */
  findReference: "search_ui",
  /** Makes an uploaded build the live version of a component. */
  publish: "publish_ui",
  /** Reads one reference: its screenshots, notes and element spec. */
  readReference: "get_ui_details",
  /** Searches the gallery, and opens it as a view where the host renders MCP Apps. */
  search: "search_ui",
  /** Reserves a build before its files are uploaded: get_ui_upload_urls with only the slug. */
  startPublish: "get_ui_upload_urls",
  /** Hands out one signed upload URL per file of a build. */
  uploads: "get_ui_upload_urls",
} as const;
