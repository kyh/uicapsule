"use client";

import { Suspense, useReducer, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/button";
import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { OTPInput } from "@repo/ui/components/otp-input";
import { toast } from "@repo/ui/components/toast";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";

import { AuthPanel, authLinkClassName } from "./auth-panel.tsx";

const CODE_LENGTH = 6;

const emailSchema = z.object({ email: z.email("Invalid email address") });

const continuationSchema = z.object({
  redirect: z.literal(true),
  url: z.string(),
});

const CODE_ERRORS = new Map([
  ["INVALID_OTP", "That code isn't right. Check it and try again."],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many tries. Send a new code."],
]);

const errorMessageOf = (error: { code?: string; message?: string }) =>
  CODE_ERRORS.get(error.code ?? "") ?? error.message ?? "Something went wrong. Try again.";

const sendCode = async (email: string) => {
  try {
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });

    return error ? errorMessageOf(error) : undefined;
  } catch {
    return "Unable to connect. Try again.";
  }
};

type FlowState =
  | { readonly step: "email" }
  | {
      readonly step: "code";
      readonly email: string;
      readonly failure: string | undefined;
      readonly resending: boolean;
    };

type FlowEvent =
  | { readonly type: "sent"; readonly email: string }
  | { readonly type: "back" }
  | { readonly type: "resend" }
  | { readonly type: "resent"; readonly failure: string | undefined }
  | { readonly type: "failed"; readonly failure: string | undefined };

const reduceFlow = (state: FlowState, event: FlowEvent) => {
  switch (event.type) {
    case "sent": {
      return {
        email: event.email,
        failure: undefined,
        resending: false,
        step: "code",
      } satisfies FlowState;
    }

    case "back": {
      return { step: "email" } satisfies FlowState;
    }

    case "resend": {
      return state.step === "code" ? { ...state, resending: true } : state;
    }

    case "resent": {
      return state.step === "code" ? { ...state, failure: event.failure, resending: false } : state;
    }

    case "failed": {
      return state.step === "code" ? { ...state, failure: event.failure } : state;
    }

    default: {
      const exhaustive: never = event;
      throw new Error(`Unknown sign-in event: ${JSON.stringify(exhaustive)}`);
    }
  }
};

const legalLinkClassName = "hover:text-foreground underline underline-offset-4 transition";

const EmailStep = ({ onSent }: { onSent: (email: string) => void }) => {
  const form = useForm({
    defaultValues: {
      email: "",
    },
    resolver: zodResolver(emailSchema),
  });

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  const handleSendCode = form.handleSubmit(async ({ email }) => {
    const failure = await sendCode(email);

    if (failure !== undefined) {
      form.setError("root", { message: failure });

      return;
    }

    onSent(email);
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        void handleSendCode(e);
      }}
    >
      <Field>
        <FieldLabel className="sr-only" htmlFor="email">
          Email
        </FieldLabel>
        <Input
          id="email"
          data-test="email-input"
          required
          type="email"
          placeholder="name@example.com"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect="off"
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        <FieldError className="text-center" errors={errors.email ? [errors.email] : undefined} />
      </Field>
      <FieldError className="text-center" errors={errors.root ? [errors.root] : undefined} />
      <Button type="submit" loading={isSubmitting}>
        Continue with email
      </Button>
      <p className="text-muted-foreground text-center text-xs text-balance">
        No password: we email you a {CODE_LENGTH}-digit code. By continuing you agree to the{" "}
        <Link className={legalLinkClassName} href="/terms">
          Terms of Use
        </Link>{" "}
        and{" "}
        <Link className={legalLinkClassName} href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
};

const CodeStep = ({
  email,
  failure,
  onFailure,
}: {
  email: string;
  failure: string | undefined;
  onFailure: (failure: string | undefined) => void;
}) => {
  const router = useRouter();
  const continuation = useRef<string>(undefined);

  return (
    <Field>
      <FieldLabel className="sr-only" htmlFor="code">
        Sign-in code
      </FieldLabel>
      <OTPInput
        id="code"
        data-test="code-input"
        length={CODE_LENGTH}
        group
        autoFocus
        onInput={() => {
          onFailure(undefined);
        }}
        verify={async (otp) => {
          try {
            const { data, error } = await authClient.signIn.emailOtp({
              email,
              name: email.split("@")[0] ?? "User",
              otp,
            });

            continuation.current = continuationSchema.safeParse(data).data?.url;

            onFailure(error ? errorMessageOf(error) : undefined);

            return !error;
          } catch {
            onFailure("Unable to connect. Try again.");

            return false;
          }
        }}
        onSuccess={() => {
          if (continuation.current !== undefined) {
            window.location.assign(continuation.current);

            return;
          }

          router.replace("/");
          router.refresh();
        }}
      />
      <FieldError
        className="text-center"
        errors={failure === undefined ? undefined : [{ message: failure }]}
      />
    </Field>
  );
};

const AuthSwitchLink = ({ children, href }: { children: string; href: string }) => {
  const search = useSearchParams().toString();

  return (
    <Link href={search === "" ? href : `${href}?${search}`} className={authLinkClassName}>
      {children}
    </Link>
  );
};

const footerButtonClassName = "text-foreground h-auto p-0 font-normal";

/**
 * The emailed-code sign-in. Login and Register differ only in their copy: the
 * same code signs a new address up, so both pages render this.
 */
export const AuthFlow = ({
  switchHref,
  switchLabel,
  switchPrompt,
  title,
}: {
  switchHref: string;
  switchLabel: string;
  switchPrompt: string;
  title: string;
}) => {
  const [state, dispatch] = useReducer(reduceFlow, { step: "email" });

  if (state.step === "email") {
    return (
      <AuthPanel
        title={title}
        footer={
          <>
            {switchPrompt}{" "}
            <Suspense
              fallback={
                <Link href={switchHref} className={authLinkClassName}>
                  {switchLabel}
                </Link>
              }
            >
              <AuthSwitchLink href={switchHref}>{switchLabel}</AuthSwitchLink>
            </Suspense>
          </>
        }
      >
        <EmailStep
          onSent={(email) => {
            dispatch({ email, type: "sent" });
          }}
        />
      </AuthPanel>
    );
  }

  const resend = async () => {
    dispatch({ type: "resend" });
    const failure = await sendCode(state.email);
    dispatch({ failure, type: "resent" });

    if (failure === undefined) {
      toast.success(`Sent a new code to ${state.email}`);
    }
  };

  return (
    <AuthPanel
      title="Check your email"
      lead={
        <>
          We sent a {CODE_LENGTH}-digit code to{" "}
          <span className="text-foreground wrap-anywhere">{state.email}</span>. It works for five
          minutes.
        </>
      }
      footer={
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Button
            variant="link"
            size="sm"
            type="button"
            className={footerButtonClassName}
            onClick={() => {
              dispatch({ type: "back" });
            }}
          >
            Use a different email
          </Button>
          <span className="flex items-center gap-1">
            Didn&apos;t get it?
            <Button
              variant="link"
              size="sm"
              type="button"
              className={footerButtonClassName}
              loading={state.resending}
              onClick={() => {
                void resend();
              }}
            >
              Resend code
            </Button>
          </span>
        </div>
      }
    >
      <CodeStep
        email={state.email}
        failure={state.failure}
        onFailure={(failure) => {
          dispatch({ failure, type: "failed" });
        }}
      />
    </AuthPanel>
  );
};
