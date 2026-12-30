"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ComponentProps, CSSProperties, PointerEvent, ReactNode, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
  useTransform,
  useVelocity,
} from "motion/react";
import { CheckIcon } from "lucide-react";
import { cn } from "cn";

import { Foil, FoilRim, useFoilLight } from "./foil";
import type { FoilLight, FoilSettings } from "./foil";
import { RollingPrice } from "./rolling-price";
import { useMembership } from "./use-membership";
import type { MembershipOptions, MembershipPlan, MembershipStatus } from "./use-membership";

const FONT_SHEET =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const LABEL_SWAP = {
  animate: { filter: "blur(0px)", opacity: 1, y: 0 },
  exit: { filter: "blur(3px)", opacity: 0, y: -14 },
  initial: { filter: "blur(3px)", opacity: 0, y: 14 },
  transition: { bounce: 0.15, type: "spring", visualDuration: 0.32 },
} as const;

const DEFAULT_PLANS: readonly MembershipPlan[] = [
  { id: "monthly", label: "Monthly", period: "mo", price: 4.99 },
  { id: "annual", label: "Annual", period: "yr", price: 49 },
];

const DEFAULT_FEATURES: readonly string[] = [
  "Unlimited tracks",
  "High-quality exports",
  "Priority support",
];

interface PlanSwitchProps {
  plans: readonly MembershipPlan[];
  value: string;
  onValueChange: (value: string) => void;
  disabled: boolean;
  light: FoilLight;
  bounce: number | undefined;
}

const PlanSwitch = ({
  plans,
  value,
  onValueChange,
  disabled,
  light,
  bounce = 0.25,
}: PlanSwitchProps) => {
  const index = Math.max(
    0,
    plans.findIndex((plan) => plan.id === value),
  );

  const reduced = useReducedMotion() === true;
  const position = useMotionValue(index);
  const speed = useVelocity(position);
  const x = useTransform(position, (at) => `${at * 100}%`);
  const scaleX = useTransform(speed, (velocity) => 1 + Math.min(0.14, Math.abs(velocity) * 0.018));
  const scaleY = useTransform(speed, (velocity) => 1 - Math.min(0.1, Math.abs(velocity) * 0.012));

  useEffect(() => {
    const slide = animate(
      position,
      index,
      reduced ? { duration: 0 } : { bounce, type: "spring", visualDuration: 0.38 },
    );

    return () => {
      slide.stop();
    };
  }, [bounce, index, position, reduced]);

  return (
    <RadioGroup
      data-slot="membership-card-plans"
      aria-label="Billing period"
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      className="relative flex rounded-full bg-black/40 p-0.75"
    >
      <span className="pointer-events-none absolute inset-0.75">
        <motion.span
          data-slot="membership-card-thumb"
          className="absolute inset-y-0 left-0 block"
          style={{ width: `${100 / plans.length}%`, x }}
        >
          <motion.span
            className="absolute inset-0 block rounded-full shadow-[0_2px_10px_rgb(0_0_0/0.5),0_0_22px_rgb(200_190_255/0.16)]"
            style={{ scaleX, scaleY }}
          >
            <Foil light={light} className="rounded-full" />
          </motion.span>
        </motion.span>
      </span>
      {plans.map((plan) => (
        <Radio.Root
          key={plan.id}
          value={plan.id}
          className="relative flex-1 cursor-pointer rounded-full px-4 py-1.5 text-center text-[length:calc(var(--spacing)*3)] leading-[1.5] font-semibold text-[#8b909b] outline-0 transition-colors duration-200 not-data-checked:not-data-disabled:hover:text-[#d1d5db] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-checked:font-bold data-checked:text-[#1c1c1c] data-disabled:cursor-default pointer-coarse:py-2.5"
        >
          {plan.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
};

const PriceTag = ({
  plan,
  currency,
  bounce,
}: {
  plan: MembershipPlan;
  currency: string | undefined;
  bounce: number | undefined;
}) => {
  const suffix = useRef<HTMLSpanElement>(null);
  const width = useRef(0);
  const x = useMotionValue(0);

  useIsoLayoutEffect(() => {
    const next = suffix.current?.offsetWidth ?? 0;

    if (width.current !== 0 && next !== width.current) {
      x.set(x.get() + next - width.current);
      animate(x, 0, { bounce: 0, type: "spring", visualDuration: 0.3 });
    }

    width.current = next;
  }, [plan.period, x]);

  return (
    <div className="flex shrink-0 items-baseline justify-end gap-1">
      <motion.span className="inline-block" style={{ x }}>
        <RollingPrice
          value={plan.price}
          currency={currency}
          bounce={bounce}
          className="text-[length:calc(var(--spacing)*6)] font-extrabold text-white"
        />
      </motion.span>
      <span
        ref={suffix}
        className="relative inline-block text-[length:calc(var(--spacing)*3.5)] font-medium text-[#8b909b]"
      >
        <span className="invisible">{`/${plan.period}`}</span>
        <AnimatePresence initial={false}>
          <motion.span
            key={plan.period}
            aria-hidden
            className="absolute top-0 right-0"
            initial={{ opacity: 0, y: "60%" }}
            animate={{ opacity: 1, y: "0%" }}
            exit={{ opacity: 0, y: "-60%" }}
            transition={{ bounce: 0, type: "spring", visualDuration: 0.3 }}
          >
            {`/${plan.period}`}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
};

const FeatureRow = ({
  feature,
  index,
  isMember,
  light,
}: {
  feature: string;
  index: number;
  isMember: boolean;
  light: FoilLight;
}) => (
  <li className="flex items-center gap-2.5 rounded-lg border border-white/4 bg-white/3 px-3 py-2">
    <span className="relative grid size-3 shrink-0 place-items-center text-white/60">
      <CheckIcon className="size-3" strokeWidth={3} />
      <motion.span
        className="absolute -inset-0.5 grid place-items-center overflow-hidden rounded-full text-[#1c1c1c]"
        initial={false}
        animate={{ opacity: isMember ? 1 : 0, scale: isMember ? 1 : 0.3 }}
        transition={{
          bounce: 0.45,
          delay: isMember ? 0.12 + index * 0.09 : 0,
          type: "spring",
          visualDuration: 0.3,
        }}
      >
        <Foil light={light} className="rounded-full" />
        <CheckIcon className="relative size-2.5" strokeWidth={4} />
      </motion.span>
    </span>
    <span className="text-[length:calc(var(--spacing)*3.25)] leading-[1.5] font-medium text-[#d1d5db]">
      {feature}
    </span>
  </li>
);

const Spinner = () => (
  <motion.svg
    aria-hidden
    viewBox="0 0 20 20"
    className="size-4"
    fill="none"
    strokeWidth="2.6"
    animate={{ rotate: 360 }}
    transition={{ duration: 0.8, ease: "linear", repeat: Infinity }}
  >
    <circle cx="10" cy="10" r="7.6" stroke="currentColor" opacity="0.2" />
    <path d="M10 2.4a7.6 7.6 0 0 1 7.6 7.6" stroke="currentColor" strokeLinecap="round" />
  </motion.svg>
);

interface SubscribeButtonProps {
  name: string;
  status: MembershipStatus;
  light: FoilLight;
  onPress: () => void;
  ref: Ref<HTMLButtonElement>;
}

const SubscribeButton = ({ name, status, light, onPress, ref }: SubscribeButtonProps) => {
  const glareX = useTransform(light.glare, [-1, 1], [-10, 110]);

  const chrome = useTransform(
    () =>
      `radial-gradient(42% 150% at ${glareX.get()}% 0%, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0)), linear-gradient(135deg, #ffffff 0%, #c9c9cf 46%, #a1a1aa 100%)`,
  );

  const isMember = status === "member";

  return (
    <Button
      ref={ref}
      data-slot="membership-card-subscribe"
      data-status={status}
      disabled={status !== "idle"}
      focusableWhenDisabled
      onClick={onPress}
      className="group relative isolate block w-full cursor-pointer overflow-hidden rounded-xl text-black shadow-[0_20px_25px_-5px_rgb(0_0_0/0.25),0_8px_10px_-6px_rgb(0_0_0/0.25),inset_0_1px_0_rgb(255_255_255/0.9)] outline-0 transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white active:not-data-disabled:scale-98 data-disabled:cursor-default"
    >
      <motion.span className="absolute inset-0 -z-10" style={{ backgroundImage: chrome }} />
      <span className="absolute inset-0 -z-10 bg-white/50 opacity-0 transition-opacity duration-300 group-hover:group-not-data-disabled:opacity-100" />
      {status === "processing" ? (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 -left-1/2 -z-10 w-1/2 bg-linear-to-r from-white/0 via-white to-white/0"
          animate={{ x: ["0%", "300%"] }}
          transition={{ duration: 1, ease: "easeInOut", repeat: Infinity }}
        />
      ) : null}
      <motion.span
        aria-hidden
        className="absolute inset-0 -z-10"
        initial={false}
        animate={{ clipPath: isMember ? "circle(75% at 50% 50%)" : "circle(0% at 50% 50%)" }}
        transition={{ duration: isMember ? 0.6 : 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <Foil light={light} origin="24% 190%" className="rounded-xl" />
      </motion.span>
      <span className="relative block h-11.25 text-[length:calc(var(--spacing)*3.5)] font-bold">
        <AnimatePresence initial={false}>
          <motion.span
            key={status}
            className="absolute inset-0 flex items-center justify-center gap-2 px-4"
            {...LABEL_SWAP}
          >
            {status === "idle" ? (
              <span className="truncate">{name === "" ? "Subscribe" : `Subscribe to ${name}`}</span>
            ) : null}
            {status === "processing" ? (
              <>
                <Spinner />
                Processing
              </>
            ) : null}
            {isMember ? (
              <>
                <svg
                  aria-hidden
                  viewBox="0 0 20 20"
                  className="size-4.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="3"
                >
                  <motion.path
                    d="M4 10.6 8.2 14.8 16 5.8"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.15, duration: 0.35, ease: "easeOut" }}
                  />
                </svg>
                <span className="truncate">
                  {name === "" ? "You're a member" : `You're a ${name} member`}
                </span>
              </>
            ) : null}
          </motion.span>
        </AnimatePresence>
      </span>
    </Button>
  );
};

const CardSurface = ({
  light,
  tilt = 5,
  isMember,
  children,
}: {
  light: FoilLight;
  tilt: number | undefined;
  isMember: boolean;
  children: ReactNode;
}) => {
  const lean = useReducedMotion() === true ? 0 : tilt;
  const rotateX = useTransform(light.y, (y) => -y * lean);
  const rotateY = useTransform(() => ((light.x.get() + light.glare.get()) / 2) * lean);

  return (
    <motion.div
      className="relative flex flex-col gap-4 rounded-[calc(var(--spacing)*6)] border border-white/5 bg-(--membership-card-surface,#1c1c1c) p-5 text-white shadow-[0_25px_50px_-12px_rgb(0_0_0/0.25)]"
      style={{ rotateX, rotateY }}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -inset-px rounded-[inherit]"
        initial={false}
        animate={{ opacity: isMember ? 1 : 0 }}
        transition={{ delay: isMember ? 0.2 : 0, duration: isMember ? 0.7 : 0.25 }}
      >
        <FoilRim light={light} className="blur-[7px]" />
        <FoilRim light={light} />
      </motion.span>
      {children}
    </motion.div>
  );
};

const Footer = ({
  terms,
  isMember,
  hasFailed,
  onCancel,
}: {
  terms: string;
  isMember: boolean;
  hasFailed: boolean;
  onCancel: () => void;
}) => (
  <div className="mt-3 flex h-4 items-center justify-center text-[length:calc(var(--spacing)*2.75)] leading-none text-[#8b909b]">
    {isMember ? (
      <Button
        onClick={onCancel}
        className="relative cursor-pointer rounded-sm underline decoration-white/20 underline-offset-3 outline-0 transition-colors duration-150 after:absolute after:-inset-x-4 after:-inset-y-3 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white"
      >
        Cancel membership
      </Button>
    ) : (
      <p role={hasFailed ? "alert" : undefined} className={cn(hasFailed && "text-[#ff9d9d]")}>
        {hasFailed ? "That didn't go through. Try again." : terms}
      </p>
    )}
  </div>
);

export interface MembershipCardProps extends MembershipOptions, FoilSettings {
  /** Name of the membership. */
  name?: string;
  /** Line under the name until the reader joins. */
  note?: string;
  plans?: readonly MembershipPlan[];
  /** ISO 4217 currency code. */
  currency?: string;
  features?: readonly string[];
  /** Small print under the button. */
  terms?: string;
  /** Scale of the card; it narrows on its own to fit the screen. */
  size?: number;
  /** Lean toward the pointer, in degrees. */
  tilt?: number;
  /** Overshoot of the thumb and the digits, from 0 to 1. */
  bounce?: number;
}

interface SpacingStyle extends CSSProperties {
  "--spacing": string;
}

const CAPTION = "text-[length:calc(var(--spacing)*3)] leading-[1.5] font-medium text-[#8b909b]";

export const MembershipCard = ({
  name = "Stem+",
  note = "Save 18% with annual billing",
  plans = DEFAULT_PLANS,
  defaultPlan,
  onPlanChange,
  onSubscribe,
  onCancel,
  processingTime,
  autoPlay,
  currency,
  features = DEFAULT_FEATURES,
  terms = "Secure checkout • Cancel anytime",
  hue,
  spread,
  shimmer,
  size = 1.32,
  tilt,
  bounce,
  className,
  style,
  onPointerMove,
  onPointerLeave,
  ...props
}: MembershipCardProps & Omit<ComponentProps<"section">, keyof MembershipCardProps>) => {
  const { light, release, track } = useFoilLight({ hue, shimmer, spread });

  const membership = useMembership(plans, {
    autoPlay,
    defaultPlan,
    onCancel,
    onPlanChange,
    onSubscribe,
    processingTime,
  });

  const {
    cancel,
    choose: handlePlanChange,
    hasFailed,
    isTouring,
    plan,
    since,
    status,
    subscribe: handleSubscribe,
    yieldTour,
  } = membership;

  const isMember = status === "member";
  const subscribeRef = useRef<HTMLButtonElement>(null);

  const handleCancel = () => {
    cancel();
    subscribeRef.current?.focus({ preventScroll: true });
  };

  const spacing: SpacingStyle = {
    "--spacing": `min(${4 * size}px, calc((100vw - 32px) / 92))`,
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    track(event);
    yieldTour();
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    release();
    onPointerLeave?.(event);
  };

  return plan ? (
    <MotionConfig reducedMotion="user">
      <link rel="stylesheet" href={FONT_SHEET} precedence="default" />
      <section
        data-slot="membership-card"
        data-status={status}
        aria-label={`${name} membership`.trim()}
        className={cn(
          "w-92 [font-family:Inter,ui-sans-serif,system-ui,sans-serif] antialiased perspective-[1200px]",
          className,
        )}
        {...props}
        style={{ ...style, ...spacing }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDownCapture={yieldTour}
        onKeyDownCapture={yieldTour}
      >
        <CardSurface light={light} tilt={tilt} isMember={isMember}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-[length:calc(var(--spacing)*4.5)] leading-tight font-bold tracking-tight">
                {name}
              </h2>
              <p className={cn(CAPTION, "relative")}>
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={isMember ? "since" : "note"}
                    className="block text-balance"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ bounce: 0, type: "spring", visualDuration: 0.3 }}
                  >
                    {isMember ? `Member since ${since}` : note}
                  </motion.span>
                </AnimatePresence>
              </p>
            </div>
            <PriceTag plan={plan} currency={currency} bounce={bounce} />
          </div>
          <PlanSwitch
            plans={plans}
            value={plan.id}
            onValueChange={handlePlanChange}
            disabled={status !== "idle"}
            light={light}
            bounce={bounce}
          />
          <div className="flex flex-col gap-2">
            <h3 className="px-1 text-[length:calc(var(--spacing)*2.5)] leading-[1.5] font-bold tracking-widest text-[#8b909b] uppercase">
              Included
            </h3>
            <ul className="flex flex-col gap-1">
              {features.map((feature, index) => (
                <FeatureRow
                  key={feature}
                  feature={feature}
                  index={index}
                  isMember={isMember}
                  light={light}
                />
              ))}
            </ul>
          </div>
          <div>
            <div
              aria-live={isTouring ? "off" : "polite"}
              className="mb-3 flex items-baseline justify-between px-1 text-[length:calc(var(--spacing)*3.25)] leading-[1.5]"
            >
              <span className="font-medium text-[#8b909b]">{isMember ? "Paid" : "Total due"}</span>
              <RollingPrice
                value={plan.price}
                currency={currency}
                bounce={bounce}
                cents
                className="font-bold text-white"
              />
            </div>
            <SubscribeButton
              ref={subscribeRef}
              name={name}
              status={status}
              light={light}
              onPress={handleSubscribe}
            />
            <Footer
              terms={terms}
              isMember={isMember}
              hasFailed={hasFailed}
              onCancel={handleCancel}
            />
          </div>
        </CardSurface>
      </section>
    </MotionConfig>
  ) : null;
};
