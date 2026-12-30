import { Button } from "@base-ui/react/button";
import { Dialog } from "@base-ui/react/dialog";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { NumberField } from "@base-ui/react/number-field";
import { cn } from "cn";
import { Minus, Plus, X } from "lucide-react";
import { useEffect, useReducer } from "react";
import type { CSSProperties } from "react";

import { pillVariants } from "./poster-parts";
import type { LandingSite } from "./sites";

interface TicketState {
  passenger: string;
  seats: number;
  status: "open" | "sending" | "held";
}

type TicketAction =
  | { type: "name"; passenger: string }
  | { type: "seats"; seats: number }
  | { type: "send" | "hold" | "reset" };

const EMPTY: TicketState = { passenger: "", seats: 1, status: "open" };

const ticketReducer = (state: TicketState, action: TicketAction) => {
  switch (action.type) {
    case "name": {
      return { ...state, passenger: action.passenger };
    }

    case "seats": {
      return { ...state, seats: action.seats };
    }

    case "send": {
      return { ...state, status: "sending" } satisfies TicketState;
    }

    case "hold": {
      return { ...state, status: "held" } satisfies TicketState;
    }

    case "reset": {
      return EMPTY;
    }

    default: {
      return state;
    }
  }
};

const LABEL = "font-(family-name:--mono) text-[10.4px] leading-4 uppercase";

const STEP =
  "grid size-9 cursor-pointer place-items-center outline-0 -outline-offset-2 outline-(--ink) transition-colors hover:bg-(--ink) hover:text-(--paper) focus-visible:outline-2 data-disabled:pointer-events-none data-disabled:opacity-35";

const seatsOf = (count: number) => `${count} ${count === 1 ? "seat" : "seats"}`;

interface TicketDialogProps {
  mission: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  site: LandingSite;
  style: CSSProperties;
}

export const TicketDialog = ({ mission, onOpenChange, open, site, style }: TicketDialogProps) => {
  const [{ passenger, seats, status }, dispatch] = useReducer(ticketReducer, EMPTY);
  const held = status === "held";

  useEffect(() => {
    if (status !== "sending") {
      return () => null;
    }

    const timer = window.setTimeout(() => {
      dispatch({ type: "hold" });
    }, 900);

    return () => {
      window.clearTimeout(timer);
    };
  }, [status]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(shown) => {
        if (!shown) {
          dispatch({ type: "reset" });
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#121212]/45 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          className="fixed top-1/2 left-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-1/2 text-(--ink) outline-0 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:translate-y-[calc(-50%+24px)] data-starting-style:opacity-0 motion-reduce:transition-opacity"
          data-slot="mars-ticket"
          style={style}
        >
          <div className="border-[1.5px] border-(--ink) bg-(--paper) p-6 pb-7">
            <div className={cn("flex items-start justify-between", LABEL)}>
              <span>{mission}</span>
              <Dialog.Close
                aria-label="Close"
                className="-m-2 grid size-9 cursor-pointer place-items-center rounded-full outline-0 -outline-offset-2 outline-(--ink) focus-visible:outline-2"
              >
                <X className="size-4" strokeWidth={1.5} />
              </Dialog.Close>
            </div>
            <Dialog.Title className="mt-3 font-(family-name:--display) text-[44px] leading-[0.95] tracking-[-0.02em]">
              {held ? "Seat held" : "One way"}
            </Dialog.Title>
            <Dialog.Description className="mt-2 font-(family-name:--mono) text-xs leading-5">
              {held
                ? `${seatsOf(seats)} on the first crossing to ${site.name}. Bring a coat.`
                : `Landing at ${site.name}, Base ${site.base}. Seven months out, no return leg.`}
            </Dialog.Description>
            {held ? null : (
              <Form
                className="mt-6 grid gap-5"
                onFormSubmit={() => {
                  dispatch({ type: "send" });
                }}
              >
                <Field.Root className="grid gap-1" name="passenger">
                  <Field.Label className={LABEL}>Passenger</Field.Label>
                  <Field.Control
                    required
                    autoComplete="off"
                    className="h-10 border-b-[1.5px] border-(--ink) bg-transparent font-(family-name:--sans) text-base font-bold outline-0 placeholder:font-normal placeholder:text-(--ink)/55 focus:border-(--rust) data-invalid:border-(--rust)"
                    placeholder="Name on the manifest"
                    value={passenger}
                    onValueChange={(name) => {
                      dispatch({ passenger: name, type: "name" });
                    }}
                  />
                  <Field.Error
                    className={cn(LABEL, "text-[color-mix(in_srgb,var(--rust)_82%,black)]")}
                    match="valueMissing"
                  >
                    We need a name for the manifest
                  </Field.Error>
                </Field.Root>
                <NumberField.Root
                  max={4}
                  min={1}
                  value={seats}
                  onValueChange={(count) => {
                    dispatch({ seats: count ?? 1, type: "seats" });
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className={LABEL} id="mars-ticket-seats">
                      Seats
                    </span>
                    <NumberField.Group className="flex border-[1.5px] border-(--ink)">
                      <NumberField.Decrement className={STEP}>
                        <Minus className="size-3.5" />
                      </NumberField.Decrement>
                      <NumberField.Input
                        aria-labelledby="mars-ticket-seats"
                        className="w-10 border-x-[1.5px] border-(--ink) bg-transparent text-center font-(family-name:--mono) text-base outline-0 focus-visible:bg-(--ink) focus-visible:text-(--paper)"
                      />
                      <NumberField.Increment className={STEP}>
                        <Plus className="size-3.5" />
                      </NumberField.Increment>
                    </NumberField.Group>
                  </div>
                </NumberField.Root>
                <Button
                  className={cn(
                    pillVariants({ tone: "accent" }),
                    "justify-self-start py-2 data-disabled:opacity-60",
                  )}
                  disabled={status === "sending"}
                  focusableWhenDisabled
                  type="submit"
                >
                  {status === "sending" ? "Holding…" : "Hold my seat"}
                </Button>
              </Form>
            )}
          </div>
          <div
            className={cn(
              "grid grid-cols-[1fr_auto] gap-x-6 border-[1.5px] border-t-0 border-(--ink) bg-(--forest) p-6 text-(--paper) transition-[translate,rotate] duration-500 ease-[cubic-bezier(0.2,1.3,0.4,1)] motion-reduce:transition-none",
              LABEL,
              held && "translate-y-3 rotate-[1.4deg] border-t-[1.5px]",
            )}
          >
            <span className="truncate">{passenger === "" ? "Passenger" : passenger}</span>
            <span className="text-right">{seatsOf(seats)}</span>
            <span>{site.name}</span>
            <span className="text-right">Base {site.base}</span>
            <span aria-live="polite">{held ? "Held until launch" : "Not yet held"}</span>
            <span className="text-right">No. {String(site.crew * 7 + seats).padStart(4, "0")}</span>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
