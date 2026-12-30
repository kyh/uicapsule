"use client";

import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { ArrowRight, Search } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

export interface GoalFieldProps {
  error: string;
  label: string;
  note: string;
  onSubmitGoal: () => void;
  onValueChange: (goal: string) => void;
  placeholder: string;
  value: string;
}

/** The search-pill question. Its form id lets a button elsewhere on the page submit it. */
export const GoalField = ({
  error,
  label,
  note,
  onSubmitGoal,
  onValueChange,
  placeholder,
  value,
  className,
  ...props
}: GoalFieldProps & Omit<ComponentProps<typeof Form>, "children" | keyof GoalFieldProps>) => (
  <Form
    data-slot="goal-field"
    className={cn("relative w-73 max-md:w-[min(85vw,21rem)]", className)}
    {...props}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmitGoal();
    }}
  >
    <Field.Root invalid={error !== ""} name="goal">
      <Field.Label className="sr-only">{label}</Field.Label>
      <span className="flex items-center gap-3 rounded-full bg-[#f5f5f5] px-6 max-md:px-5 text-[#757575] outline-[#111] transition-[scale,background-color] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] focus-within:outline-2 hover:bg-[#eee] motion-safe:hover:scale-102">
        <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />
        <Field.Control
          autoComplete="off"
          className="h-10.25 w-full min-w-0 cursor-text bg-transparent text-sm text-[#111] outline-0 placeholder:text-[#757575] placeholder:opacity-100 max-md:text-base"
          enterKeyHint="go"
          maxLength={80}
          placeholder={placeholder}
          value={value}
          onValueChange={onValueChange}
        />
      </span>
      <Field.Error
        className="absolute inset-x-0 top-full mt-2.5 font-[Gaegu,cursive] text-lg leading-5 text-[#c2410c]"
        match={error !== ""}
      >
        {error}
      </Field.Error>
    </Field.Root>
    <output className="absolute inset-x-0 top-full mt-2.5 font-[Gaegu,cursive] text-lg leading-5 text-[#666]">
      {error === "" ? note : ""}
    </output>
  </Form>
);

export interface EngineButtonProps {
  revving: boolean;
}

export const EngineButton = ({
  children,
  revving,
  className,
  ...props
}: EngineButtonProps & Omit<ComponentProps<typeof Button>, keyof EngineButtonProps>) => {
  const calm = useReducedMotion() ?? false;

  return (
    <Button
      data-slot="engine-button"
      aria-busy={revving}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-full bg-[#111] px-8 py-4 text-[15px] leading-6 font-semibold whitespace-nowrap text-white outline-0 outline-offset-3 outline-[#111] transition-[translate,scale,box-shadow] duration-300 focus-visible:outline-2 active:scale-97 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-[0_10px_20px_rgb(0_0_0/0.1)]",
        className,
      )}
      type="submit"
      {...props}
    >
      {children}
      <motion.span
        aria-hidden="true"
        animate={{ rotate: revving && !calm ? 1080 : 0 }}
        className="grid size-6 place-items-center rounded-full bg-white/20"
        transition={revving ? { duration: 0.95, ease: [0.6, 0, 0.9, 0.6] } : { duration: 0 }}
      >
        <ArrowRight className="size-3" strokeWidth={3} />
      </motion.span>
    </Button>
  );
};
