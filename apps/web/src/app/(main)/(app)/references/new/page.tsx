import { Suspense } from "react";
import type { Metadata } from "next";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { requirePageSession } from "#/lib/page-session.ts";

import { RequestForm } from "../../request/request-form.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "New reference",
};

const NewReference = async () => {
  await requirePageSession("/references/new");

  return <RequestForm />;
};

const Page = () => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(32)))] w-full max-w-5xl flex-col gap-8 p-6 sm:p-8 lg:gap-12 lg:p-20">
    <h1 className="rule-t rule-b py-4 text-3xl leading-snug tracking-tight lg:text-4xl">
      New reference
    </h1>
    <Suspense fallback={<WireframeLoader className="min-h-96 flex-1" />}>
      <NewReference />
    </Suspense>
  </main>
);

export default Page;
