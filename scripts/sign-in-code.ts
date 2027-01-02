import { getAuth } from "@repo/service/auth";

import "./workspace-folder.ts";

const [email = "dev@uicapsule.local"] = process.argv.slice(2);

try {
  console.log(await getAuth().api.createVerificationOTP({ body: { email, type: "sign-in" } }));
  process.exit(0);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
