"use client";

import { useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/button";
import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { OTPInput } from "@repo/ui/components/otp-input";
import { toast } from "@repo/ui/components/toast";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";
import { authFailureOf } from "#/lib/auth-failure.ts";
import { signInEntryOf, signInFailureOf } from "#/lib/claude-sign-in.ts";
import { nextPath } from "#/lib/next-path.ts";

import { AuthPanel, authAsideClassName } from "./auth-panel.tsx";
import { ChatGPTButton } from "#/components/chatgpt-button.tsx";
import { ClaudeButton } from "#/components/claude-button.tsx";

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

const UNREACHABLE = "Unable to connect. Try again.";

const messageOf = (thrown: Error) => {
  const failure = authFailureOf(thrown);

  if (failure === null) {
    return UNREACHABLE;
  }

  return (
    CODE_ERRORS.get(failure.code ?? "") ?? failure.message ?? "Something went wrong. Try again."
  );
};

const sendCode = async (email: string) => {
  try {
    await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });

    return { failure: undefined };
  } catch (error) {
    return { failure: error instanceof Error ? messageOf(error) : UNREACHABLE };
  }
};

type FlowState =
  | { readonly step: "claude" }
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
    const { failure } = await sendCode(email);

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
        <div className="relative">
          <FieldLabel htmlFor="email" variant="inset" className="absolute top-2 left-2.75">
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
            variant="inset-label"
            aria-invalid={errors.email ? true : undefined}
            {...register("email")}
          />
        </div>
        <FieldError align="center" errors={errors.email ? [errors.email] : undefined} />
      </Field>
      <FieldError align="center" errors={errors.root ? [errors.root] : undefined} />
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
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
              const answer = await authClient.signIn.emailOtp({
                email,
                name: email.split("@")[0] ?? "User",
                otp,
              });

              continuation.current = continuationSchema.safeParse(answer).data?.url;

              onFailure(undefined);

              return true;
            } catch (error) {
              onFailure(error instanceof Error ? messageOf(error) : UNREACHABLE);

              return false;
            }
          }}
          onSuccess={() => {
            if (continuation.current !== undefined) {
              window.location.assign(continuation.current);

              return;
            }

            const next = nextPath(window.location.search, window.location.origin);

            if (next !== null) {
              window.location.assign(next);

              return;
            }

            router.replace("/");
            router.refresh();
          }}
        />
        <FieldError
          align="center"
          errors={failure === undefined ? undefined : [{ message: failure }]}
        />
      </Field>
      <p className="text-muted-foreground flex flex-wrap items-center justify-center gap-1 text-sm">
        Didn&apos;t receive a code?
        <Button
          variant="link-underline"
          size="inline"
          type="button"
          loading={resending}
          onClick={onResend}
        >
          Request new code
        </Button>
      </p>
      <Button
        type="button"
        size="lg"
        className="w-full"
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

const PROVIDER_NAMES = { chatgpt: "ChatGPT", claude: "Claude" } as const;

type Provider = keyof typeof PROVIDER_NAMES;

const providerRefusalOf = (thrown: Error, provider: Provider) => {
  const failure = authFailureOf(thrown);

  return failure === null
    ? UNREACHABLE
    : (failure.message ?? `Unable to reach ${PROVIDER_NAMES[provider]}. Try again.`);
};

const useProviderSignIn = () => {
  const signIn = useMutation({
    mutationFn: async (provider: Provider) =>
      await authClient.signIn.social({
        callbackURL: nextPath(window.location.search, window.location.origin) ?? "/",
        errorCallbackURL: `${window.location.pathname}${window.location.search}`,
        provider,
      }),
    networkMode: "always",
  });

  const pending = signIn.isPending || signIn.isSuccess ? signIn.variables : null;

  return {
    failure: signIn.isError ? providerRefusalOf(signIn.error, signIn.variables) : undefined,
    pending,
    signIn: (provider: Provider) => {
      if (pending === null) {
        signIn.mutate(provider);
      }
    },
  };
};

const ProviderChoice = ({
  chatgpt,
  claude,
  failure,
}: {
  chatgpt: boolean;
  claude: boolean;
  failure: string | null;
}) => {
  const provider = useProviderSignIn();
  const shown = provider.failure ?? failure ?? undefined;

  return (
    <div className="flex flex-col gap-2">
      {claude ? (
        <ClaudeButton
          className="w-full"
          redirecting={provider.pending === "claude"}
          onClick={() => {
            provider.signIn("claude");
          }}
        />
      ) : null}
      {chatgpt ? (
        <ChatGPTButton
          className="w-full"
          redirecting={provider.pending === "chatgpt"}
          onClick={() => {
            provider.signIn("chatgpt");
          }}
        />
      ) : null}
      <FieldError align="center" errors={shown === undefined ? undefined : [{ message: shown }]} />
    </div>
  );
};

/** The emailed-code sign-in, which also signs a new address up, with Claude and ChatGPT beside it when the app has a client for each. */
export const AuthFlow = ({ chatgpt, claude }: { chatgpt: boolean; claude: boolean }) => {
  const search = useSearchParams().toString();
  const [state, dispatch] = useReducer(reduceFlow, { step: signInEntryOf(search, claude) });
  const providerFailure = signInFailureOf(search);

  if (state.step === "claude") {
    return (
      <AuthPanel
        title="Continue to UICapsule with Claude"
        lead="Sign in to UICapsule, or create your account, with your Claude account."
        asides={
          <Button
            variant="link"
            type="button"
            className={authAsideClassName}
            onClick={() => {
              dispatch({ type: "back" });
            }}
          >
            Use a different login
          </Button>
        }
      >
        <ProviderChoice chatgpt={false} claude failure={providerFailure} />
      </AuthPanel>
    );
  }

  if (state.step === "email") {
    return (
      <AuthPanel title="Log in" titleHidden>
        <div className="flex flex-col gap-4">
          {chatgpt || claude ? (
            <>
              <ProviderChoice chatgpt={chatgpt} claude={claude} failure={providerFailure} />
              <div className="text-muted-foreground flex items-center gap-3 text-xs">
                <span className="bg-border h-px flex-1" />
                or
                <span className="bg-border h-px flex-1" />
              </div>
            </>
          ) : null}
          <EmailStep
            onSent={(email) => {
              dispatch({ email, type: "sent" });
            }}
          />
        </div>
      </AuthPanel>
    );
  }

  const resend = async () => {
    dispatch({ type: "resend" });
    const { failure } = await sendCode(state.email);
    dispatch({ failure, type: "resent" });

    if (failure === undefined) {
      toast.success(`Sent a new code to ${state.email}`);
    }
  };

  return (
    <AuthPanel
      title="Log in"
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
