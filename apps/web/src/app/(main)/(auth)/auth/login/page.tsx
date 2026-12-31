import { Suspense } from "react";
import type { Metadata } from "next";
import { CHATGPT_SIGN_IN, CLAUDE_SIGN_IN } from "@repo/service/auth";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Login",
};

const Page = () => (
  <Suspense>
    <AuthFlow chatgpt={CHATGPT_SIGN_IN} claude={CLAUDE_SIGN_IN} />
  </Suspense>
);

export default Page;
