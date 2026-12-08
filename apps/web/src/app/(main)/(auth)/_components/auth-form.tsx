"use client";

import { Suspense, useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/button";
import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { OTPInput } from "@repo/ui/components/otp-input";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";

import {
  AuthLink,
  AuthPanel,
  authAsideClassName,
  authButtonClassName,
  authSurfaceClassName,
} from "./auth-panel.tsx";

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
        <div
          className={cn(
            authSurfaceClassName,
            "focus-within:inset-ring-foreground has-aria-invalid:inset-ring-destructive flex h-14 flex-col justify-center px-4 transition-shadow",
          )}
        >
          <label htmlFor="email" className="text-foreground pb-0.5 text-xs">
            Email
          </label>
          <input
            id="email"
            data-test="email-input"
            required
            type="email"
            placeholder="name@example.com"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect="off"
            className="placeholder:text-muted-foreground w-full bg-transparent text-base outline-none md:text-sm"
            aria-invalid={errors.email ? true : undefined}
            {...register("email")}
          />
        </div>
        <FieldError className="text-center" errors={errors.email ? [errors.email] : undefined} />
      </Field>
      <FieldError className="text-center" errors={errors.root ? [errors.root] : undefined} />
      <Button type="submit" className={authButtonClassName} loading={isSubmitting}>
        Continue with email
      </Button>
    </form>
  );
};

const CodeStep = ({
  email,
  failure,
  onFailure,
  onResend,
  resending,
}: {
  email: string;
  failure: string | undefined;
  onFailure: (failure: string | undefined) => void;
  onResend: () => void;
  resending: boolean;
}) => {
  const router = useRouter();
  const continuation = useRef<string>(undefined);
  const [checking, setChecking] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <Field>
        <FieldLabel className="sr-only" htmlFor="code">
          Sign-in code
        </FieldLabel>
        <OTPInput
          id="code"
          data-test="code-input"
          length={CODE_LENGTH}
          joined
          autoFocus
          onInput={() => {
            onFailure(undefined);
          }}
          onStateChange={(state) => {
            setChecking(state === "verifying" || state === "success");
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
      <p className="text-muted-foreground flex flex-wrap items-center justify-center gap-1 text-sm">
        Didn&apos;t receive a code?
        <Button
          variant="link"
          type="button"
          className="text-foreground decoration-foreground/40 h-auto p-0 text-sm font-medium underline underline-offset-4"
          loading={resending}
          onClick={onResend}
        >
          Request new code
        </Button>
      </p>
      <Button
        type="button"
        className={authButtonClassName}
        loading={checking}
        onClick={() => {
          document.querySelector<HTMLInputElement>("#code")?.focus();
        }}
      >
        Verify
      </Button>
    </div>
  );
};

const AuthSwitchLink = ({ children, href }: { children: string; href: string }) => {
  const search = useSearchParams().toString();

  return <AuthLink href={search === "" ? href : `${href}?${search}`}>{children}</AuthLink>;
};

/**
 * The emailed-code sign-in. Login and Register differ only in their copy: the
 * same code signs a new address up, so both pages render this.
 */
export const AuthFlow = ({
  switchHref,
  switchLabel,
  title,
}: {
  switchHref: string;
  switchLabel: string;
  title: string;
}) => {
  const [state, dispatch] = useReducer(reduceFlow, { step: "email" });

  if (state.step === "email") {
    return (
      <AuthPanel
        title={title}
        titleHidden
        asides={
          <Suspense fallback={<AuthLink href={switchHref}>{switchLabel}</AuthLink>}>
            <AuthSwitchLink href={switchHref}>{switchLabel}</AuthSwitchLink>
          </Suspense>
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
      title={title}
      titleHidden
      lead={
        <span className="text-foreground">
          A {CODE_LENGTH}-digit verification code has been sent to{" "}
          <strong className="font-semibold wrap-anywhere">{state.email}</strong>.
        </span>
      }
      asides={
        <Button
          variant="link"
          type="button"
          className={authAsideClassName}
          onClick={() => {
            dispatch({ type: "back" });
          }}
        >
          Use a different email
        </Button>
      }
    >
      <CodeStep
        email={state.email}
        failure={state.failure}
        resending={state.resending}
        onResend={() => {
          void resend();
        }}
        onFailure={(failure) => {
          dispatch({ failure, type: "failed" });
        }}
      />
    </AuthPanel>
  );
};
