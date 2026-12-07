/**
 * Every tool `/mcp` lists, grouped the way an app directory shows them: the ones that open a view,
 * the ones that only read, and the ones that write or delete. The install page and its Markdown
 * read this; `account-tools.test.ts` and `check:agent-endpoints` hold it to what the server lists,
 * so a renamed or added tool fails there until it is named here.
 */
export const MCP_TOOLS = {
  interactive: ["search_components"],
  readOnly: [
    "get_component",
    "get_reference",
    "list_my_components",
    "list_references",
    "search_references",
  ],
  write: [
    "build_reference",
    "delete_reference",
    "get_upload_urls",
    "publish_component",
    "save_reference",
    "set_component_visibility",
    "start_publish",
    "start_reference",
    "unpublish_component",
    "update_reference",
  ],
} as const satisfies Record<string, readonly string[]>;

/** The tools that need no account: the gallery's search and the component it returns. */
export const MCP_GALLERY_TOOLS = ["search_components", "get_component"] as const;

/**
 * The tools copy and the install page's demos name, by the job each does, so a rename is made
 * here once.
 */
export const mcpTool = {
  /** Reads one component: its source, dependencies and install command. */
  details: "get_component",
  /** Finds the user's saved references. */
  findReference: "list_references",
  /** Makes an uploaded build the live version of a component. */
  publish: "publish_component",
  /** Reads one reference: its screenshots, notes and element spec. */
  readReference: "get_reference",
  /** Searches the gallery, and opens it as a view where the host renders MCP Apps. */
  search: "search_components",
  /** Reserves a build before its files are uploaded. */
  startPublish: "start_publish",
  /** Hands out one signed upload URL per file of a build. */
  uploads: "get_upload_urls",
} as const;
