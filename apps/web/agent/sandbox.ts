import { sessionMayHoldCredentials } from "@repo/service/build/agent-build";
import { installCodeTooling } from "eve/extensions/code/sandbox";
import { defineSandbox } from "eve/sandbox";
import { VercelSandbox } from "eve/sandbox/vercel";
import { z } from "zod";

import rootPackage from "../../../package.json" with { type: "json" };
import { blobAccess, sandboxNetworkPolicy } from "./lib/blob-access.ts";

const PNPM = z
  .object({ packageManager: z.string().regex(/^pnpm@\d+\.\d+\.\d+(?:\+\S+)?$/u) })
  .transform(({ packageManager }) => packageManager.replace(/\+\S+$/u, ""))
  .parse(rootPackage);

const TOOLING = [
  "sudo apt-get update -q",
  "sudo apt-get install -y -q ffmpeg jq python3",
  "sudo npm install -g n",
  "sudo n 26",
  `sudo npm install -g ${PNPM} agent-browser@0.43.0`,
  "agent-browser install --with-deps",
  "node --version | grep -q '^v26\\.'",
  "ffmpeg -version",
  "jq --version",
  "python3 --version",
  "agent-browser --version",
].join(" && ");

const sandboxEnvSchema = z.object({
  BLOB_READ_WRITE_TOKEN: z.string().default(""),
  NEXT_PUBLIC_ASSETS_URL: z.string().default(""),
});

export const environment = VercelSandbox.environment({
  prepare: async (sandbox) => {
    const result = await sandbox.run({ command: TOOLING });

    if (result.exitCode !== 0) {
      throw new Error(`request builder tooling failed: ${result.stderr}`);
    }

    await installCodeTooling(sandbox);
  },
});

/**
 * Opens a session's sandbox. Only a session that may hold credentials (not an `account` build,
 * whose brief someone else wrote) gets the Blob store, and then only as a placeholder token the
 * firewall swaps for the real one.
 */
export default defineSandbox(async ({ session }) => {
  const env = sandboxEnvSchema.parse(process.env);

  const blob = (await sessionMayHoldCredentials(session.id))
    ? blobAccess(env.BLOB_READ_WRITE_TOKEN)
    : null;

  return await environment.open({
    env: {
      ...blob?.env,
      EVE_BASE_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_ASSETS_URL: env.NEXT_PUBLIC_ASSETS_URL,
      TURBO_TELEMETRY_DISABLED: "1",
    },
    networkPolicy: sandboxNetworkPolicy(blob),
    resources: { vcpus: 8 },
  });
});
