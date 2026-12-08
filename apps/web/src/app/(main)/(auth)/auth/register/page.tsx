import type { Metadata } from "next";

import { AuthFlow } from "#/app/(main)/(auth)/_components/auth-form.tsx";

export const metadata: Metadata = {
  title: "Register",
};

const Page = () => (
  <AuthFlow title="Create an account" switchHref="/auth/login" switchLabel="Log in instead" />
);

export default Page;
