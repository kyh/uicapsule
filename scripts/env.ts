const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app a script drives, with no trailing slash: SMOKE_URL, else the local server on PORT. */
export const appUrl = () =>
  (text(process.env.SMOKE_URL) ?? `http://localhost:${text(process.env.PORT) ?? "3000"}`).replace(
    /\/$/u,
    "",
  );

/** The database this process was pointed at, or undefined when unset or blank. */
export const databaseUrl = () => text(process.env.TURSO_DATABASE_URL);

/** What the assets Blob scripts read: the host, the store token and the public origin. */
export const blobEnv = () => ({
  BLOB_READ_WRITE_TOKEN: text(process.env.BLOB_READ_WRITE_TOKEN),
  CLAUDE_CODE_REMOTE: text(process.env.CLAUDE_CODE_REMOTE),
  NEXT_PUBLIC_ASSETS_URL: text(process.env.NEXT_PUBLIC_ASSETS_URL),
  VERCEL_BLOB_API_URL: text(process.env.VERCEL_BLOB_API_URL),
});

/** This process's whole environment for the skills CLI, with its telemetry off. */
export const skillsCliEnv = () => ({ ...process.env, DISABLE_TELEMETRY: "1" });

/** A Chromium for `pnpm prove` other than the one Playwright installed, such as a system one. */
export const chromiumPath = () => text(process.env.PROVE_CHROMIUM);
