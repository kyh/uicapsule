"use client";

import { useEffect, useReducer, useRef } from "react";
import type { ComponentProps, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { AuthPanel, RING } from "./auth-panel";
import type { AuthCopy } from "./auth-panel";
import { EclipseLight } from "./eclipse-light";
import type { EclipsePhase } from "./eclipse-light";
import { defaultProviders } from "./provider-marks";
import type { AuthProvider } from "./provider-marks";

const FONTS =
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@400..600&display=swap";

export type SignInRequest =
  | { identifier: string; method: "passcode"; passcode: string }
  | { method: "provider"; provider: string };

interface EclipseCopy extends AuthCopy {
  corner: string;
  signOut: string;
  spine: string[];
  status: Record<EclipsePhase, string>;
  version: string;
  welcome: string;
  welcomeNote: string;
}

const defaultCopy: EclipseCopy = {
  badge: "AURA.IDENTITY",
  corner: "SYS.CORE // ON-LINE",
  divider: "Standard protocol",
  identifier: "IDENTIFIER",
  passcode: "PASSCODE",
  pending: "LINKING",
  signOut: "Sign out",
  spine: ["TELE", "=", "PROMPT", "-3R"],
  status: {
    error: "UPLINK_REFUSED_",
    idle: "UPLINK_STANDBY_",
    pending: "UPLINK_NEGOTIATING_",
    success: "UPLINK_ESTABLISHED_",
  },
  submit: "INITIALIZE UPLINK",
  subtitle: "Secure bio-metric or credential access.",
  title: "Authenticate",
  version: "V03.01",
  welcome: "Signed in",
  welcomeNote: "The uplink is yours.",
};

const THEMES = {
  dark: {
    "--alarm": "#ffabb0",
    "--edge": "rgb(255 255 255 / 0.05)",
    "--faint": "rgb(255 255 255 / 0.36)",
    "--fill": "rgb(255 255 255 / 0.07)",
    "--fill-hover": "rgb(255 255 255 / 0.13)",
    "--glass":
      "linear-gradient(100deg, rgb(6 14 36 / 0.1), rgb(6 14 36 / 0.68) 17%, rgb(8 14 30 / 0.5))",
    "--halo": "rgb(255 255 255 / 0.24)",
    "--ink": "#ffffff",
    "--page": "#030407",
    "--ring": "#8fb4ff",
    "--soft": "rgb(255 255 255 / 0.74)",
  },
  light: {
    "--alarm": "#b4141f",
    "--edge": "rgb(0 0 0 / 0.05)",
    "--faint": "rgb(0 0 0 / 0.42)",
    "--fill": "rgb(0 0 0 / 0.06)",
    "--fill-hover": "rgb(0 0 0 / 0.1)",
    "--glass":
      "linear-gradient(100deg, rgb(245 247 250 / 0.15), rgb(245 247 250 / 0.72) 17%, rgb(245 247 250 / 0.55))",
    "--halo": "rgb(0 0 0 / 0.2)",
    "--ink": "#050608",
    "--page": "#f5f7fa",
    "--ring": "#2f62d8",
    "--soft": "rgb(0 0 0 / 0.64)",
  },
};

const FAMILY = {
  "--mono": "'JetBrains Mono', ui-monospace, monospace",
  "--sans": "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
};

const EMAIL = /^\S+@\S+$/u;

const chargeOf = (identifier: string, passcode: string) => {
  const name = EMAIL.test(identifier) ? 1 : Math.min(0.8, identifier.length / 16);

  return name * 0.5 + Math.min(1, passcode.length / 8) * 0.5;
};

interface State {
  identifier: string;
  message: string;
  passcode: string;
  phase: EclipsePhase;
  provider: string | null;
  revealed: boolean;
  theme: "dark" | "light";
  visit: number;
}

type Action =
  | { type: "accept" }
  | { type: "edit"; field: "identifier" | "passcode"; value: string }
  | { type: "refuse"; message: string }
  | { type: "reveal"; revealed: boolean }
  | { type: "send"; provider: string | null }
  | { type: "sign-out" }
  | { type: "theme"; theme: State["theme"] };

const initialState = (theme: State["theme"], visit = 0) => ({
  identifier: "",
  message: "",
  passcode: "",
  phase: "idle" as const,
  provider: null,
  revealed: false,
  theme,
  visit,
});

const reducer = (state: State, action: Action) => {
  switch (action.type) {
    case "accept": {
      return { ...state, message: "", passcode: "", phase: "success" as const, revealed: false };
    }

    case "edit": {
      return { ...state, [action.field]: action.value, message: "", phase: "idle" as const };
    }

    case "refuse": {
      return { ...state, message: action.message, phase: "error" as const, provider: null };
    }

    case "reveal": {
      return { ...state, revealed: action.revealed };
    }

    case "send": {
      return { ...state, message: "", phase: "pending" as const, provider: action.provider };
    }

    case "sign-out": {
      return initialState(state.theme, state.visit + 1);
    }

    case "theme": {
      return { ...state, theme: action.theme };
    }

    default: {
      return state;
    }
  }
};

interface LightOptions {
  bend?: number;
  core?: string;
  drift?: boolean;
  fringe?: string;
  glow?: number;
  speed?: number;
  wave?: number;
  width?: number;
}

interface OwnProps {
  copy?: Partial<EclipseCopy>;
  defaultTheme?: "dark" | "light";
  light?: LightOptions;
  onSignOut?: () => void;
  onSubmit?: (request: SignInRequest) => Promise<void> | void;
  providers?: AuthProvider[];
}

type EclipseLoginProps = Omit<ComponentProps<"main">, keyof OwnProps | "children"> & OwnProps;

const TECH =
  "font-(family-name:--mono) text-[10px] tracking-[0.2em] text-(--soft) uppercase pointer-events-none";

const useSignIn = (theme: State["theme"], onSubmit: OwnProps["onSubmit"]) => {
  const [state, dispatch] = useReducer(reducer, theme, initialState);
  const passcode = useRef<HTMLInputElement>(null);
  const exit = useRef<HTMLElement>(null);
  const attempt = useRef(0);
  const { phase } = state;

  useEffect(
    () => () => {
      attempt.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (phase === "success") {
      exit.current?.focus({ preventScroll: true });
    }

    if (phase === "error") {
      passcode.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  const send = async (request: SignInRequest) => {
    if (phase === "pending") {
      return;
    }

    attempt.current += 1;

    const { current } = attempt;

    dispatch({ provider: request.method === "provider" ? request.provider : null, type: "send" });

    try {
      await onSubmit?.(request);

      if (current === attempt.current) {
        dispatch({ type: "accept" });
      }
    } catch (error) {
      if (current === attempt.current) {
        dispatch({
          message: error instanceof Error ? error.message : "Sign in failed. Try again.",
          type: "refuse",
        });
      }
    }
  };

  return { dispatch, exit, passcode, send, state };
};

interface WelcomeProps {
  copy: EclipseCopy;
  exitRef: Ref<HTMLElement>;
  onExit: () => void;
  open: boolean;
  still: boolean;
}

const Welcome = ({ copy, exitRef, onExit, open, still }: WelcomeProps) => (
  <AnimatePresence>
    {open ? (
      <motion.section
        key="welcome"
        data-slot="eclipse-welcome"
        aria-labelledby="eclipse-welcome"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: still ? 0 : 0.2 } }}
        transition={{ delay: still ? 0 : 0.85, duration: still ? 0 : 0.7 }}
        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center"
      >
        <h2
          id="eclipse-welcome"
          className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em]"
        >
          {copy.welcome}
        </h2>
        <p className="text-sm text-(--soft)">{copy.welcomeNote}</p>
        <Button
          ref={exitRef}
          onClick={onExit}
          className={cn(
            "mt-6 h-12 cursor-pointer rounded-full bg-(--fill) px-6 text-sm font-semibold transition-colors duration-200 hover:bg-(--fill-hover)",
            RING,
          )}
        >
          {copy.signOut}
        </Button>
      </motion.section>
    ) : null}
  </AnimatePresence>
);

export const EclipseLogin = ({
  className,
  copy: copyOverrides,
  defaultTheme = "dark",
  light,
  onSignOut,
  onSubmit,
  providers = defaultProviders,
  style,
  ...props
}: EclipseLoginProps) => {
  const { dispatch, exit, passcode, send, state } = useSignIn(defaultTheme, onSubmit);
  const still = useReducedMotion() ?? false;
  const panel = useRef<HTMLDivElement>(null);
  const { phase, theme } = state;
  const dark = theme === "dark";
  const copy = { ...defaultCopy, ...copyOverrides };
  const signedIn = phase === "success";

  return (
    <main
      data-phase={phase}
      data-slot="eclipse-login"
      data-theme={theme}
      className={cn(
        "relative isolate flex min-h-svh w-full justify-center overflow-hidden bg-(--page) font-(family-name:--sans) text-(--ink) antialiased",
        className,
      )}
      style={{ ...FAMILY, ...THEMES[theme], ...style }}
      {...props}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <EclipseLight
        {...light}
        anchor={panel}
        base={THEMES[theme]["--page"]}
        charge={signedIn ? 1 : chargeOf(state.identifier, state.passcode)}
        core={dark ? light?.core : "#050608"}
        fringe={dark ? light?.fringe : "#8ba3cc"}
        light={!dark}
        phase={phase}
        className="absolute inset-0 -z-10"
      />

      <p
        className={cn(
          TECH,
          "absolute top-6 left-6 sm:top-12 sm:left-12 [@media(max-height:860px)]:top-8",
        )}
      >
        {copy.corner}
      </p>
      <output className={cn(TECH, "absolute bottom-6 left-6 sm:bottom-12 sm:left-12")}>
        {copy.status[phase]}
      </output>
      <p
        aria-hidden
        className={cn(
          TECH,
          "absolute top-1/2 right-12 hidden origin-right translate-x-0 -translate-y-1/2 items-center gap-6 [writing-mode:vertical-rl] before:opacity-50 before:content-['['] after:opacity-50 after:content-[']'] xl:flex",
        )}
      >
        {copy.spine.map((word) => (
          <span key={word}>{word}</span>
        ))}
      </p>

      <div className="absolute top-3 right-4 z-20 flex items-center gap-4 sm:top-12 sm:right-12 [@media(max-height:860px)]:top-5">
        <span className="hidden font-(family-name:--mono) text-xs text-(--soft) sm:inline">
          {copy.version}
        </span>
        <Button
          aria-label={dark ? "Dark theme, switch to light" : "Light theme, switch to dark"}
          onClick={() => {
            dispatch({ theme: dark ? "light" : "dark", type: "theme" });
          }}
          className={cn(
            "flex h-10 cursor-pointer items-center gap-2 rounded-full bg-(--page)/60 px-4 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--edge)] backdrop-blur-md transition-[background-color] duration-200 hover:bg-(--page)/85",
            RING,
          )}
        >
          {dark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
          {dark ? "DARK" : "LIGHT"}
        </Button>
      </div>

      <div className="grid w-full max-w-360 items-center px-4 py-20 sm:p-12 lg:grid-cols-2 [@media(max-height:860px)]:pt-20 [@media(max-height:860px)]:pb-8">
        <motion.div
          ref={panel}
          inert={signedIn}
          initial={false}
          animate={
            signedIn
              ? { filter: "blur(12px)", opacity: 0, scale: still ? 1 : 0.94 }
              : { filter: "blur(0px)", opacity: 1, scale: 1 }
          }
          transition={{
            delay: signedIn || still ? 0 : 0.5,
            duration: still ? 0 : 0.45,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="mx-auto w-full max-w-110 lg:col-start-2 lg:translate-x-[7.6%]"
        >
          <AuthPanel
            key={state.visit}
            copy={copy}
            identifier={state.identifier}
            message={state.message}
            passcode={state.passcode}
            passcodeRef={passcode}
            pending={phase === "pending" || signedIn}
            pendingProvider={state.provider}
            providers={providers}
            revealed={state.revealed}
            onIdentifierChange={(value) => {
              dispatch({ field: "identifier", type: "edit", value });
            }}
            onPasscodeChange={(value) => {
              dispatch({ field: "passcode", type: "edit", value });
            }}
            onProvider={(provider) => {
              void send({ method: "provider", provider: provider.id });
            }}
            onRevealChange={(revealed) => {
              dispatch({ revealed, type: "reveal" });
            }}
            onSubmit={() => {
              void send({
                identifier: state.identifier,
                method: "passcode",
                passcode: state.passcode,
              });
            }}
          />
        </motion.div>
      </div>

      <Welcome
        copy={copy}
        exitRef={exit}
        open={signedIn}
        still={still}
        onExit={() => {
          dispatch({ type: "sign-out" });
          onSignOut?.();
        }}
      />
    </main>
  );
};
