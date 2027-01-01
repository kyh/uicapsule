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

/** What the assets Blob scripts read: the public origin. `@vercel/blob` reads its own credential. */
export const blobEnv = () => ({
  NEXT_PUBLIC_ASSETS_URL: text(process.env.NEXT_PUBLIC_ASSETS_URL),
});

/** This process's whole environment for the skills CLI, with its telemetry off. */
export const skillsCliEnv = () => ({ ...process.env, DISABLE_TELEMETRY: "1" });

/** This process's whole environment for git, which fails on a missing repository instead of asking for a login. */
export const gitEnv = () => ({ ...process.env, GIT_TERMINAL_PROMPT: "0" });

/** What a process that runs someone else's code gets: enough to start Node and a browser, and no secret. */
export const envWithoutSecrets = () => ({
  E2E_CHROMIUM: process.env.E2E_CHROMIUM,
  HOME: process.env.HOME,
  PATH: process.env.PATH,
});

/** A Chromium for `pnpm e2e` other than the one Playwright installed, such as a system one. */
export const chromiumPath = () => text(process.env.E2E_CHROMIUM);
