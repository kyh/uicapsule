/** The directory `pnpm` was run from, which a relative output path resolves against. */
export const invokedFrom = () => process.env.INIT_CWD ?? process.cwd();
