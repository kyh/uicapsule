import { getAuth } from "@repo/service/auth";
import { z } from "zod";

import "./workspace-folder.ts";

const args = z.tuple([z.email(), z.enum(["admin", "user"])]).safeParse(process.argv.slice(2));

if (!args.success) {
  console.error("Usage: pnpm set-role <email> <admin|user>");
  process.exit(1);
}

const [email, role] = args.data;

try {
  const { internalAdapter } = await getAuth().$context;
  const found = await internalAdapter.findUserByEmail(email);

  if (!found) {
    console.error(`No account for ${email}`);
    process.exit(1);
  }

  await internalAdapter.updateUser(found.user.id, { role });
  console.log(`${email} (${found.user.id}) is now ${role}`);
  process.exit(0);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
