import { Button } from "@base-ui/react/button";
import { Checkbox } from "@base-ui/react/checkbox";
import { ScrollArea } from "@base-ui/react/scroll-area";
import { cn } from "cn";
import { Plus, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { InlineEditor } from "./inline-editor";
import { focusField, usePlanner } from "./planner-context";
import type { PlannerTask } from "./planner-state";

const boxClass =
  "relative mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border border-(--ink-light) transition-colors duration-200 after:absolute after:-inset-3";

const Tick = () => (
  <svg aria-hidden className="size-full" fill="none" viewBox="0 0 16 16">
    <path
      d="M5 8.4 7.3 10.6 11.2 5.9"
      stroke="white"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.4"
    />
  </svg>
);

const TickBox = ({ live, page, task }: TaskProps) => {
  const { dispatch } = usePlanner();
  const reduced = useReducedMotion() ?? false;
  const done = task.done ?? false;

  if (!live) {
    return (
      <span className={cn(boxClass, done && "border-(--accent) bg-(--accent)")}>
        {done ? <Tick /> : null}
      </span>
    );
  }

  return (
    <Checkbox.Root
      aria-label={task.text}
      checked={done}
      className={cn(
        boxClass,
        "cursor-pointer outline-0 outline-offset-2 outline-(--accent) hover:border-(--accent) focus-visible:outline-2 data-checked:border-(--accent) data-checked:bg-(--accent)",
      )}
      onCheckedChange={(checked) => {
        dispatch({ done: checked, id: task.id, page, type: "toggle-task" });
      }}
    >
      <Checkbox.Indicator
        render={
          <motion.span
            animate={{ opacity: 1, scale: 1 }}
            className="block size-full"
            initial={{ opacity: 0, scale: reduced ? 1 : 0.4 }}
            transition={{ bounce: 0.35, type: "spring", visualDuration: 0.22 }}
          />
        }
      >
        <Tick />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
};

interface TaskProps {
  live: boolean;
  page: string;
  task: PlannerTask;
}

const Strike = ({ children, done }: { children: string; done: boolean }) => (
  <span
    className={cn(
      "bg-[linear-gradient(var(--blush),var(--blush))] bg-size-[0%_1px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-450 ease-[cubic-bezier(0.3,0.7,0.2,1)] motion-reduce:transition-none",
      done && "bg-size-[100%_1px] text-(--ink-done)",
    )}
  >
    {children}
  </span>
);

const TaskMeta = ({ task }: { task: PlannerTask }) =>
  task.tag !== undefined || task.due !== undefined ? (
    <span className="mt-1 flex items-center gap-3 text-[11.2px] leading-[13px] text-(--ink-light)">
      {task.tag === undefined ? null : (
        <span className="rounded-[10px] bg-(--desk) px-2 py-0.5 text-[9.6px] leading-[11px] tracking-[0.5px] uppercase">
          {task.tag}
        </span>
      )}
      {task.due}
    </span>
  ) : null;

const TaskRow = ({ live, page, task }: TaskProps) => {
  const { dispatch, state } = usePlanner();
  const editing = live && state.editing === task.id;
  const textClass = "text-[15.2px] leading-[1.4]";

  const commit = (text: string, keyboard: boolean) => {
    dispatch(
      text === ""
        ? { id: task.id, page, type: "remove-task" }
        : { id: task.id, page, text, type: "rename-task" },
    );
    dispatch({ refocus: keyboard ? task.id : "", type: "close" });
  };

  return (
    <li
      data-slot="planner-task"
      className="group/task flex items-start gap-4 border-b border-(--ink-faint) py-3"
    >
      <TickBox live={live} page={page} task={task} />
      <div className="min-w-0 flex-1">
        {editing ? (
          <InlineEditor
            className={textClass}
            label="Priority"
            placeholder="Write a priority"
            text={task.text}
            onCommit={commit}
          />
        ) : null}
        {live && !editing ? (
          <Button
            ref={state.refocus === task.id ? focusField : undefined}
            className={cn(
              textClass,
              "block cursor-text rounded-xs text-left outline-0 outline-offset-2 outline-(--accent) focus-visible:outline-2",
            )}
            onClick={() => {
              dispatch({ id: task.id, type: "edit" });
            }}
          >
            <Strike done={task.done ?? false}>{task.text}</Strike>
          </Button>
        ) : null}
        {live ? null : (
          <span className={cn(textClass, "block")}>
            <Strike done={task.done ?? false}>{task.text}</Strike>
          </span>
        )}
        <TaskMeta task={task} />
      </div>
      {live ? (
        <Button
          aria-label={`Remove ${task.text || "priority"}`}
          className="-mr-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-(--ink-light) opacity-0 outline-0 outline-(--accent) transition-opacity group-hover/task:opacity-100 hover:text-(--accent-ink) focus-visible:opacity-100 focus-visible:outline-2 pointer-coarse:hidden"
          onClick={() => {
            dispatch({ id: task.id, page, type: "remove-task" });
          }}
        >
          <X className="size-3" />
        </Button>
      ) : (
        <span className="-mr-1 size-6 shrink-0" />
      )}
    </li>
  );
};

interface PrioritiesProps {
  live: boolean;
  page: string;
  tasks: PlannerTask[];
}

export const Priorities = ({ live, page, tasks }: PrioritiesProps) => {
  const { dispatch } = usePlanner();
  const rows = tasks.map((task) => <TaskRow key={task.id} live={live} page={page} task={task} />);

  const addClass =
    "flex h-8 w-full items-center gap-4 rounded-xs text-left text-[13.6px] text-(--ink-light)";

  const addFace = (
    <>
      <span className="grid size-[18px] place-items-center">
        <Plus className="size-3.5" strokeWidth={1.5} />
      </span>
      Add a priority
    </>
  );

  if (!live) {
    return (
      <div className="h-full overflow-hidden">
        <ul>{rows}</ul>
        <span className={addClass}>{addFace}</span>
      </div>
    );
  }

  return (
    <ScrollArea.Root className="h-full">
      <ScrollArea.Viewport className="-mx-1.5 h-full px-1.5 outline-0 outline-(--accent) focus-visible:outline-2">
        <ul>{rows}</ul>
        <Button
          className={cn(
            addClass,
            "cursor-pointer outline-0 -outline-offset-2 outline-(--accent) transition-colors hover:text-(--accent-ink) focus-visible:outline-2",
          )}
          onClick={() => {
            dispatch({ page, type: "add-task" });
          }}
        >
          {addFace}
        </Button>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar className="absolute -right-3 flex w-1 justify-center rounded-full opacity-0 transition-opacity data-hovering:opacity-100 data-scrolling:opacity-100">
        <ScrollArea.Thumb className="w-full rounded-full bg-(--ink-done)" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
};
