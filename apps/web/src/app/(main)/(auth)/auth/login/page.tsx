import type { Metadata } from "next";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Login",
};

const Page = () => (
  <AuthFlow title="Welcome back" switchHref="/auth/register" switchLabel="Create an account" />
);

export default Page;
