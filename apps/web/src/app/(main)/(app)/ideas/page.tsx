import type { Metadata } from "next";

import { IdeasView } from "./ideas-view.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Your ideas",
};

const Page = () => (
  <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 p-6 sm:p-8 lg:p-20">
    <h1 className="text-3xl leading-snug lg:text-4xl">Your ideas</h1>
    <IdeasView />
  </main>
);

export default Page;
