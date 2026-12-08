import type { Metadata } from "next";

import { SettingsView } from "./settings-view.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Settings",
};

const Page = () => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(16)))] w-full max-w-3xl flex-col gap-10 p-6 sm:p-8 lg:p-20">
    <h1 className="rule-t rule-b py-4 text-3xl leading-snug tracking-tight lg:text-4xl">
      Settings
    </h1>
    <SettingsView />
  </main>
);

export default Page;
