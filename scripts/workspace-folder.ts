import path from "node:path";

// WARNING: a `file:` database URL counts from a workspace's folder, so a script that opens one imports this.
process.chdir(path.join(import.meta.dirname, "../packages/service"));
