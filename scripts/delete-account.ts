import { getAuth } from "@repo/service/auth";

import "./workspace-folder.ts";

const [email] = process.argv.slice(2);

if (email === undefined || email === "") {
  console.error("Usage: pnpm delete-account <email>");
  process.exit(1);
}

try {
  const { internalAdapter } = await getAuth().$context;
  const found = await internalAdapter.findUserByEmail(email);

  if (!found) {
    console.error(`No account for ${email}`);
    process.exit(1);
  }

  await internalAdapter.deleteUser(found.user.id);
  console.log(`Deleted ${email} (${found.user.id}) and its files`);
  process.exit(0);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
