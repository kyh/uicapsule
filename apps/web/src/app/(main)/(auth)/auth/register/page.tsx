import type { Metadata } from "next";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Register",
};

const Page = () => (
  <AuthFlow
    title="Create an account"
    description="Save references, publish your own components and let your agent build from them."
    switchPrompt="Already have an account?"
    switchHref="/auth/login"
    switchLabel="Login"
  />
);

export default Page;
