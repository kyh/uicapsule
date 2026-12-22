const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The Turso database, or a local `file:` one; undefined when unset or blank. */
export const tursoUrl = () => text(process.env.TURSO_DATABASE_URL);

/** The database's token; a local file takes none. */
export const tursoAuthToken = () => text(process.env.TURSO_AUTH_TOKEN);
