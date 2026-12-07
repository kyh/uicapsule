import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";

import { AuthPanel, authLinkClassName } from "#/app/(main)/(auth)/_components/auth-panel.tsx";

export const metadata: Metadata = {
  title: "Sign-in error",
};

const messages = new Map([
  ["access_denied", "Access was denied, so the app wasn't connected."],
  ["invalid_client", "The app that sent you here isn't registered, or its registration expired."],
  ["invalid_redirect", "The app asked to send you back to an address it didn't register."],
  ["invalid_request", "The app's sign-in request was missing something or out of date."],
  ["invalid_scope", "The app asked for access UICapsule doesn't give."],
  ["login_required", "You need to sign in before the app can connect."],
  ["unsupported_response_type", "The app asked to sign in in a way UICapsule doesn't support."],
]);

const fallback = "Something went wrong while signing in.";

const codeOf = (value: string | string[] | undefined) => {
  const code = Array.isArray(value) ? value[0] : value;

  return code !== undefined && /^[\w-]{1,64}$/u.test(code) ? code : undefined;
};

const ErrorPanel = ({ code }: { code: string | undefined }) => (
  <AuthPanel
    icon={<TriangleAlertIcon className="text-muted-foreground size-6" strokeWidth={1.5} />}
    title="Sign-in didn't go through"
    description={(code === undefined ? undefined : messages.get(code.toLowerCase())) ?? fallback}
    footer={
      <>
        If you came from an agent or app, start the sign-in again from there. Still stuck?{" "}
        <Link className={authLinkClassName} href="/contact">
          Contact support
        </Link>
        {code === undefined ? null : (
          <>
            {" "}
            and mention{" "}
            <code className="bg-muted text-foreground rounded px-1 py-0.5 text-xs">{code}</code>
          </>
        )}
        .
      </>
    }
  >
    <div className="flex flex-wrap gap-2">
      <Button nativeButton={false} render={<Link href="/auth/login" />}>
        Sign in again
      </Button>
      <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
        Back to the gallery
      </Button>
    </div>
  </AuthPanel>
);

const ErrorFromQuery = async ({ searchParams }: Pick<PageProps<"/auth/error">, "searchParams">) => {
  const query = await searchParams;

  return <ErrorPanel code={codeOf(query.error)} />;
};

const Page = ({ searchParams }: PageProps<"/auth/error">) => (
  <Suspense fallback={<ErrorPanel code={undefined} />}>
    <ErrorFromQuery searchParams={searchParams} />
  </Suspense>
);

export default Page;
