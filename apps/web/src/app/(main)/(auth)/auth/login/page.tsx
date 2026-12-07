import type { Metadata } from "next";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Login",
};

const Page = () => (
  <AuthFlow
    title="Welcome back"
    description="Sign in to save references, publish components and connect your agent."
    switchPrompt="Don't have an account?"
    switchHref="/auth/register"
    switchLabel="Register"
  />
);

export default Page;
