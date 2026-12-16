import { Suspense } from "react";
import type { Metadata } from "next";
import { CLAUDE_SIGN_IN } from "@repo/service/auth";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Login",
};

const Page = () => (
  <Suspense>
    <AuthFlow claude={CLAUDE_SIGN_IN} />
  </Suspense>
);

export default Page;
