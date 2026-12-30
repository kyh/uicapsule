"use client";

import type { ComponentProps, ReactNode, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { Toggle } from "@base-ui/react/toggle";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { cn } from "cn";

import type { AuthProvider } from "./provider-marks";

export const RING =
  "outline-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)";

export interface AuthCopy {
  badge: string;
  divider: string;
  identifier: string;
  passcode: string;
  pending: string;
  submit: string;
  subtitle: string;
  title: string;
}

interface AuthFieldProps extends ComponentProps<typeof Field.Control> {
  children?: ReactNode;
  errors: Partial<Record<"typeMismatch" | "valueMissing", string>>;
  label: string;
}

const AuthField = ({ children, className, errors, label, name, ...props }: AuthFieldProps) => (
  <Field.Root name={name} className="flex flex-col gap-2">
    <div className="flex items-baseline justify-between gap-3 px-4 text-xs">
      <Field.Label className="font-medium text-(--soft)">{label}</Field.Label>
      {Object.entries(errors).map(([match, message]) => (
        <Field.Error
          key={match}
          match={match === "typeMismatch" ? "typeMismatch" : "valueMissing"}
          className="text-right text-(--alarm)"
        >
          {message}
        </Field.Error>
      ))}
    </div>
    <div className="relative">
      <Field.Control
        className={cn(
          "h-14 w-full rounded-full bg-(--fill) px-6 text-base text-(--ink) transition-[background-color,box-shadow] duration-300 outline-0 placeholder:text-(--faint) hover:bg-(--fill-hover) focus:bg-(--fill-hover) focus:shadow-[0_0_0_1.5px_var(--ring)] data-invalid:shadow-[0_0_0_1.5px_var(--alarm)] sm:text-[15px]",
          className,
        )}
        {...props}
      />
      {children}
    </div>
  </Field.Root>
);

interface AuthPanelProps extends Omit<ComponentProps<"section">, "onSubmit"> {
  copy: AuthCopy;
  identifier: string;
  message: string;
  onIdentifierChange: (value: string) => void;
  onPasscodeChange: (value: string) => void;
  onProvider: (provider: AuthProvider) => void;
  onRevealChange: (revealed: boolean) => void;
  onSubmit: () => void;
  passcode: string;
  passcodeRef: Ref<HTMLInputElement>;
  pending: boolean;
  pendingProvider: string | null;
  providers: AuthProvider[];
  revealed: boolean;
}

export const AuthPanel = ({
  className,
  copy,
  identifier,
  message,
  onIdentifierChange,
  onPasscodeChange,
  onProvider,
  onRevealChange,
  onSubmit,
  passcode,
  passcodeRef,
  pending,
  pendingProvider,
  providers,
  revealed,
  ...props
}: AuthPanelProps) => (
  <section
    aria-labelledby="eclipse-title"
    data-slot="auth-panel"
    className={cn(
      "flex w-full max-w-110 flex-col gap-8 rounded-[36px] bg-(image:--glass) p-7 shadow-[inset_0_0_0_1px_var(--edge)] backdrop-blur-xl sm:rounded-[48px] sm:p-12",
      className,
    )}
    {...props}
  >
    <header className="flex flex-col gap-1">
      <p className="mb-2 self-start rounded-full bg-(--fill) px-3 py-1 font-(family-name:--mono) text-[11px] tracking-[0.1em]">
        {copy.badge}
      </p>
      <h1
        id="eclipse-title"
        className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-balance"
      >
        {copy.title}
      </h1>
      <p className="text-sm text-(--soft)">{copy.subtitle}</p>
    </header>

    <fieldset className="grid grid-cols-3 gap-4">
      <legend className="sr-only">Sign in with a provider</legend>
      {providers.map((provider) => (
        <Button
          key={provider.id}
          aria-label={`Continue with ${provider.name}`}
          disabled={pending}
          focusableWhenDisabled
          data-active={pendingProvider === provider.id || undefined}
          onClick={() => {
            onProvider(provider);
          }}
          className={cn(
            "flex h-14 cursor-pointer items-center justify-center rounded-full bg-(--fill) transition-[background-color,transform,opacity] duration-200 hover:-translate-y-0.5 hover:bg-(--fill-hover) active:translate-y-0 active:scale-97 data-active:bg-(--ink) data-active:text-(--page) data-disabled:pointer-events-none not-data-active:data-disabled:opacity-40",
            RING,
          )}
        >
          {provider.mark}
        </Button>
      ))}
    </fieldset>

    <p className="flex items-center gap-4 font-(family-name:--mono) text-[10px] tracking-[0.1em] text-(--soft) uppercase before:h-0.5 before:flex-1 before:rounded-full before:bg-(--fill) after:h-0.5 after:flex-1 after:rounded-full after:bg-(--fill)">
      {copy.divider}
    </p>

    <Form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex flex-col gap-4">
        <AuthField
          autoCapitalize="none"
          autoComplete="username"
          errors={{
            typeMismatch: "Use name@domain.net",
            valueMissing: "Enter your email",
          }}
          inputMode="email"
          label={copy.identifier}
          name="username"
          placeholder="user@domain.net"
          readOnly={pending}
          required
          spellCheck={false}
          type="email"
          value={identifier}
          onValueChange={onIdentifierChange}
        />
        <AuthField
          ref={passcodeRef}
          autoComplete="current-password"
          className="pr-14"
          errors={{ valueMissing: "Enter your passcode" }}
          label={copy.passcode}
          name="password"
          placeholder="••••••••••••"
          readOnly={pending}
          required
          type={revealed ? "text" : "password"}
          value={passcode}
          onValueChange={onPasscodeChange}
        >
          <Toggle
            aria-label="Show passcode"
            pressed={revealed}
            onPressedChange={onRevealChange}
            className={cn(
              "absolute inset-y-2 right-2 flex w-10 cursor-pointer items-center justify-center rounded-full text-(--soft) transition-colors duration-200 hover:text-(--ink) data-pressed:text-(--ink)",
              RING,
            )}
          >
            {revealed ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </Toggle>
        </AuthField>
      </div>

      <p role="alert" className="flex h-12 items-center px-4 text-sm text-(--alarm)">
        {message}
      </p>

      <Button
        type="submit"
        disabled={pending}
        focusableWhenDisabled
        className={cn(
          "group/submit flex h-16 cursor-pointer items-center justify-center gap-2 rounded-full bg-(--ink) font-semibold tracking-[0.02em] text-(--page) shadow-[0_0_40px_var(--halo)] transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_64px_var(--halo)] active:translate-y-0 active:scale-99 data-disabled:pointer-events-none data-disabled:opacity-80",
          RING,
        )}
      >
        {pending && pendingProvider === null ? copy.pending : copy.submit}
        <ArrowRight
          aria-hidden
          className="size-5 transition-transform duration-200 group-hover/submit:translate-x-1"
          strokeWidth={1.75}
        />
      </Button>
    </Form>
  </section>
);
