import { Field } from "@base-ui/react/field";
import { Toolbar } from "@base-ui/react/toolbar";
import { cn } from "cn";
import type { ReactNode } from "react";

import { describeDay, describeMonth, WEEKDAY_INITIALS } from "./calendar";
import type { PlannerSpread } from "./calendar";
import { usePlanner } from "./planner-context";
import type { PlannerEntry } from "./planner-state";
import { Priorities } from "./priorities";
import { Schedule } from "./schedule";

interface PageProps {
  live: boolean;
  spread: PlannerSpread;
}

const PageBody = ({ children }: { children: ReactNode }) => {
  const { single } = usePlanner();

  return (
    <div
      className={cn("relative flex h-full flex-col", single ? "py-9 pl-12 pr-5" : "px-14 py-12")}
    >
      {children}
    </div>
  );
};

interface PageHeaderProps {
  end: string;
  live: boolean;
  start: string;
  subtitle: string;
  title: string;
}

const PageHeader = ({ end, live, start, subtitle, title }: PageHeaderProps) => {
  const Heading = live ? "h1" : "p";

  return (
    <header>
      <div className="mb-2 flex items-center gap-3 text-[10.4px] leading-3 tracking-[2px] text-(--accent-ink) uppercase">
        <span>{start}</span>
        <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--blush)_30%,transparent)]" />
        <span>{end}</span>
      </div>
      <Heading className="font-(family-name:--serif) text-[40px] leading-[1.1]">{title}</Heading>
      <p className="mt-1 font-(family-name:--serif) text-[19.2px] leading-[25px] text-(--ink-medium) italic">
        {subtitle}
      </p>
    </header>
  );
};

const written = (entry: PlannerEntry | undefined) =>
  (entry?.events?.length ?? 0) + (entry?.tasks?.length ?? 0);

const DayPage = ({ live, spread }: PageProps) => {
  const { state } = usePlanner();
  const entry = state.book[spread.key];
  const day = describeDay(spread.key);

  return (
    <PageBody>
      <PageHeader
        end={entry?.label ?? `Day ${day.dayOfYear}`}
        live={live}
        start={`Week ${day.week}`}
        subtitle={day.long}
        title={day.weekday}
      />
      <Schedule events={entry?.events ?? []} live={live} page={spread.key} />
    </PageBody>
  );
};

const blanks = (name: string, count: number) =>
  Array.from({ length: count }, (_, index) => (
    <span key={`${name}-${index}`} className="border-t border-(--ink-faint)" />
  ));

const MonthPage = ({ live, spread }: PageProps) => {
  const { onOpen, state, today } = usePlanner();
  const month = describeMonth(spread.key);
  const busy = month.days.filter((day) => written(state.book[day.key]) > 0).length;

  const cellClass = (key: string) =>
    cn(
      "relative flex h-[62px] w-full flex-col items-center pt-2.5 font-(family-name:--serif) text-[17px] leading-7",
      written(state.book[key]) > 0 ? "text-(--ink)" : "text-(--ink-light)",
    );

  const face = (key: string, number: number) => (
    <>
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full transition-colors duration-200 group-hover/day:bg-[color-mix(in_srgb,var(--blush)_40%,transparent)]",
          key === today && "bg-(--accent) text-white group-hover/day:bg-(--accent)",
        )}
      >
        {number}
      </span>
      <span className="mt-1 flex gap-0.5">
        {(state.book[key]?.events ?? []).slice(0, 4).map((event) => (
          <span
            key={event.id}
            className={cn(
              "size-1 rounded-full",
              event.quiet === true ? "bg-(--ink-done)" : "bg-(--accent)",
            )}
          />
        ))}
      </span>
    </>
  );

  const trail = (7 - ((month.lead + month.days.length) % 7)) % 7;

  const gridClass = "mt-2 grid grid-cols-7";

  return (
    <PageBody>
      <PageHeader
        end={String(month.year)}
        live={live}
        start={`Weeks ${month.weeks.join("–")}`}
        subtitle={busy === 1 ? "One day written" : `${busy} days written`}
        title={month.name}
      />
      <div
        aria-hidden
        className="mt-9 grid grid-cols-7 text-center text-[10.4px] tracking-[2px] text-(--ink-light)"
      >
        {WEEKDAY_INITIALS.map((initial, index) => (
          <span key={`${initial}-${index * 1}`}>{initial}</span>
        ))}
      </div>
      {live ? (
        <Toolbar.Root aria-label={`Days in ${month.name}`} className={gridClass}>
          {blanks("lead", month.lead)}
          {month.days.map((day) => (
            <Toolbar.Button
              key={day.key}
              aria-current={day.key === today ? "date" : undefined}
              aria-label={describeDay(day.key).long}
              className={cn(
                cellClass(day.key),
                "group/day cursor-pointer border-t border-(--ink-faint) outline-0 -outline-offset-2 outline-(--accent) focus-visible:outline-2",
              )}
              onClick={() => {
                onOpen(day.key);
              }}
            >
              {face(day.key, day.number)}
            </Toolbar.Button>
          ))}
          {blanks("trail", trail)}
        </Toolbar.Root>
      ) : (
        <div className={gridClass}>
          {blanks("lead", month.lead)}
          {month.days.map((day) => (
            <span key={day.key} className={cn(cellClass(day.key), "border-t border-(--ink-faint)")}>
              {face(day.key, day.number)}
            </span>
          ))}
          {blanks("trail", trail)}
        </div>
      )}
    </PageBody>
  );
};

const Leaflet = () => (
  <svg
    aria-hidden
    className="pointer-events-none absolute -bottom-5 -right-5 w-[250px] -rotate-15 fill-current opacity-4"
    viewBox="0 0 100 100"
  >
    <path d="M50 100C40 80 20 60 20 40 20 20 40 10 50 10 60 10 80 20 80 40 80 60 60 80 50 100Z" />
    <path
      d="M50 90C45 70 30 50 30 35 30 20 45 15 50 15 55 15 70 20 70 35 70 50 55 70 50 90Z"
      opacity="0.5"
    />
    <circle cx="50" cy="30" r="5" />
  </svg>
);

const SectionTitle = ({ children, live }: { children: string; live: boolean }) => {
  const Heading = live ? "h2" : "p";

  return (
    <Heading className="font-(family-name:--serif) text-[22.4px] leading-[29px] font-semibold tracking-[-0.01em]">
      {children}
    </Heading>
  );
};

const NOTE_LINES =
  "bg-[repeating-linear-gradient(to_right,var(--ink-faint)_0_4px,transparent_4px_7px)] h-px";

const Journal = ({ live, page }: { live: boolean; page: string }) => {
  const { dispatch, state } = usePlanner();
  const notes = state.book[page]?.notes ?? "";

  const textClass =
    "absolute inset-x-0 top-8 h-40 w-full px-2.5 font-(family-name:--serif) text-[17.6px] leading-8 text-(--ink-medium) italic";

  return (
    <div data-slot="planner-journal" className="relative mt-7 h-52 shrink-0">
      {Array.from({ length: 6 }, (_, index) => (
        <span
          key={`line-${index * 32}`}
          aria-hidden
          className={cn("absolute inset-x-0", NOTE_LINES)}
          style={{ top: index * 32 + 31 }}
        />
      ))}
      {live ? (
        <Field.Root>
          <Field.Label className="sr-only">Journal and notes</Field.Label>
          <Field.Control
            className={cn(
              textClass,
              "block resize-none rounded-sm bg-transparent outline-0 outline-offset-2 outline-(--accent) select-text [scrollbar-width:none] placeholder:text-(--ink-done) focus-visible:outline-1",
            )}
            placeholder="Write something down"
            render={<textarea />}
            spellCheck={false}
            value={notes}
            onKeyDown={(event) => {
              event.stopPropagation();
            }}
            onValueChange={(value) => {
              dispatch({ notes: value, page, type: "write" });
            }}
          />
        </Field.Root>
      ) : (
        <div
          className={cn(
            textClass,
            "overflow-hidden break-words whitespace-pre-wrap",
            notes === "" && "text-(--ink-done)",
          )}
        >
          {notes === "" ? "Write something down" : notes}
        </div>
      )}
    </div>
  );
};

const ListPage = ({ live, spread }: PageProps) => {
  const { single, state } = usePlanner();
  const month = spread.kind === "month";

  return (
    <PageBody>
      <Leaflet />
      <div aria-hidden className="absolute right-6 top-6 flex gap-1">
        <span className="size-1 rounded-full bg-(--blush)" />
        <span className="size-1 rounded-full bg-(--blush) opacity-50" />
      </div>
      <div className="flex items-baseline justify-between gap-4">
        <SectionTitle live={live}>{month ? "This Month" : "Priorities"}</SectionTitle>
        {single ? (
          <span className="font-(family-name:--serif) text-sm text-(--ink-medium) italic">
            {month ? describeMonth(spread.key).name : describeDay(spread.key).short}
          </span>
        ) : null}
      </div>
      <div className="mt-5 mb-4 min-h-0 flex-1">
        <Priorities live={live} page={spread.key} tasks={state.book[spread.key]?.tasks ?? []} />
      </div>
      <SectionTitle live={live}>Journal &amp; Notes</SectionTitle>
      <Journal live={live} page={spread.key} />
    </PageBody>
  );
};

export const PlannerPage = ({ live, side, spread }: PageProps & { side: "left" | "right" }) => {
  if (side === "right") {
    return <ListPage live={live} spread={spread} />;
  }

  return spread.kind === "month" ? (
    <MonthPage live={live} spread={spread} />
  ) : (
    <DayPage live={live} spread={spread} />
  );
};
