import type { Metadata } from "next";

import { NewReferenceView } from "./new-reference-view.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "New reference",
};

const Page = () => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(32)))] w-full max-w-5xl flex-col gap-8 p-6 sm:p-8 lg:gap-12 lg:p-20">
    <h1 className="rule-t rule-b py-4 text-3xl leading-snug tracking-tight lg:text-4xl">
      New reference
    </h1>
    <NewReferenceView />
  </main>
);

export default Page;
