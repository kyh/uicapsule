import { Suspense } from "react";
import type { Metadata } from "next";

import { ConsentForm } from "#/app/(main)/(auth)/_components/consent-form.tsx";

export const metadata: Metadata = {
  title: "Allow access",
};

const Page = () => (
  <Suspense>
    <ConsentForm />
  </Suspense>
);

export default Page;
