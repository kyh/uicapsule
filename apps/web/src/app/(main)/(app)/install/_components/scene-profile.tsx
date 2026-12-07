"use client";

import { SearchIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { inspectorCss } from "@repo/inspector/styles";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Logo } from "@repo/ui/components/logo";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";

import { DemoCursor, DemoStage } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import {
  AddressBar,
  EASE_OUT,
  PRESS_MS,
  Rest,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  Window,
  move,
  press,
  restPointer,
} from "./scene-parts.tsx";
import { CARD, PlayerCard, Shot } from "./scene-player.tsx";

import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";
import type { Pointer, SceneProps } from "./scene-parts.tsx";

interface ProfileScene extends Pointer {
  build: "building" | "built" | "none" | "starting";
  page: "component" | "profile";
  tab: "components" | "references";
  visibility: "changing" | "private" | "public";
}

const LENGTH = 17_400;
const PAGE_WIDTH = 800;
const PAGE_SCALE = STAGE_WIDTH / PAGE_WIDTH;
const NAME = "Springy mini player";
const PATH = "/u/kai/springy-mini-player";

const initial: ProfileScene = {
  ...restPointer,
  build: "none",
  page: "profile",
  tab: "references",
  visibility: "private",
};

const beats: Beat<ProfileScene>[] = [
  move(900, "build", 900),
  ...press(2100),
  { at: 2100 + PRESS_MS, set: { build: "starting" } },
  { at: 2900, set: { build: "building" } },
  move(3100, "idle", 700),
  { at: 5600, set: { build: "built" } },
  move(6300, "view", 600),
  ...press(7200),
  { at: 7200 + PRESS_MS, set: { tab: "components" } },
  move(8000, "publish", 700),
  ...press(9000),
  { at: 9000 + PRESS_MS, set: { visibility: "changing" } },
  { at: 9800, set: { visibility: "public" } },
  move(10_500, "page", 500),
  ...press(11_300),
  { at: 11_300 + PRESS_MS, set: { page: "component" } },
  move(11_600, "rest", 1000),
];

const urlFor = (scene: ProfileScene) => {
  if (scene.page === "component") {
    return `www.uicapsule.com${PATH}`;
  }

  return scene.tab === "references"
    ? "www.uicapsule.com/u/kai?tab=references"
    : "www.uicapsule.com/u/kai";
};

const buildLabels = {
  building: "UICapsule agent is building",
  built: "Built",
  none: "Not built",
  starting: "Not built",
} satisfies Record<ProfileScene["build"], string>;

const SiteHeader = () => (
  <div className="bg-background relative z-10 grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-b px-4">
    <div className="flex items-center justify-start">
      <Logo />
    </div>
    <div className="border-input bg-background flex h-9 w-75 rounded-full border px-3 py-2 shadow-xs">
      <span className="flex grow items-center gap-1">
        <SearchIcon className="text-muted-foreground size-4" />
        <span className="text-muted-foreground text-sm">Search</span>
      </span>
      <kbd className="bg-background text-muted-foreground inline-flex h-full items-center rounded border px-1 font-sans text-xs">
        ⌘K
      </kbd>
    </div>
    <div className="flex items-center justify-end">
      <span className="flex size-9 items-center justify-center">
        <Avatar className="size-8">
          <AvatarFallback>KA</AvatarFallback>
        </Avatar>
      </span>
    </div>
  </div>
);

const Section = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) => (
  <section className="flex flex-col gap-4">
    <div className="flex items-center justify-between gap-4">
      <span className="font-medium">{title}</span>
      {action}
    </div>
    {children}
  </section>
);

const ReferenceRow = ({ build }: { build: ProfileScene["build"] }) => (
  <li className="flex flex-row items-center gap-3 p-4">
    <div className="bg-muted aspect-video w-32 shrink-0 overflow-hidden rounded-md">
      <span
        className="uic-inspector flex size-full items-center justify-center bg-white"
        style={{ inset: "auto", position: "relative", zIndex: 0 }}
      >
        <Shot scale={0.28} />
      </span>
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="truncate font-medium">{NAME}</span>
      <span className="text-muted-foreground truncate text-xs">
        {buildLabels[build]} · radio.example
      </span>
      <span className="flex flex-wrap items-center gap-1">
        <Badge variant="secondary">player</Badge>
        <Badge variant="secondary">spring</Badge>
        <span className="text-muted-foreground text-xs">Edit tags</span>
      </span>
    </div>
    <div className="flex flex-wrap gap-2">
      {build === "built" ? (
        <Button data-target="view" size="sm" tabIndex={-1} variant="outline">
          View component
        </Button>
      ) : null}
      {build === "none" || build === "starting" ? (
        <>
          <Button data-target="build" loading={build === "starting"} size="sm" tabIndex={-1}>
            Build with UICapsule
          </Button>
          <Button size="sm" tabIndex={-1} variant="outline">
            Your agent
          </Button>
        </>
      ) : null}
      <Button disabled={build === "building"} size="sm" tabIndex={-1} variant="ghost">
        Delete
      </Button>
    </div>
  </li>
);

const ReferencesPanel = ({ build }: { build: ProfileScene["build"] }) => (
  <Section
    action={
      <Button size="sm" tabIndex={-1} variant="outline">
        New reference
      </Button>
    }
    title="References"
  >
    <p className="text-muted-foreground text-xs">
      The UICapsule agent builds 3 references a month into your account. Build the rest with your
      own agent over <span className="underline">MCP</span>. Only you see them.
    </p>
    <div className="flex flex-col gap-2">
      <Input
        placeholder="Search by name, tag, note, author or site"
        readOnly
        tabIndex={-1}
        type="search"
      />
      <div className="flex flex-wrap gap-1">
        {["player", "spring"].map((tag) => (
          <Button key={tag} size="xs" tabIndex={-1} variant="outline">
            {tag} <span className="opacity-60">1</span>
          </Button>
        ))}
      </div>
    </div>
    <ul className="divide-y rounded-lg border">
      <ReferenceRow build={build} />
    </ul>
  </Section>
);

const ComponentsPanel = ({ visibility }: { visibility: ProfileScene["visibility"] }) => {
  const isPublic = visibility === "public";

  return (
    <Section title="Components">
      <ul className="divide-y rounded-lg border">
        <li className="flex flex-row items-center gap-3 p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-medium">{NAME}</span>
              <Badge variant="outline">{isPublic ? "Public" : "Private"}</Badge>
            </span>
            <span className="text-muted-foreground truncate font-mono text-xs">{PATH}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" tabIndex={-1} variant="outline">
              Preview
            </Button>
            {isPublic ? (
              <Button data-target="page" size="sm" tabIndex={-1} variant="outline">
                Page
              </Button>
            ) : null}
            <Button
              data-target="publish"
              loading={visibility === "changing"}
              size="sm"
              tabIndex={-1}
              variant="outline"
            >
              {isPublic ? "Make private" : "Make public"}
            </Button>
            <Button size="sm" tabIndex={-1} variant="ghost">
              Unpublish
            </Button>
          </div>
        </li>
      </ul>
    </Section>
  );
};

const Profile = ({ scene }: { scene: ProfileScene }) => (
  <div className="flex w-full flex-col gap-8 p-8">
    <span className="text-3xl leading-snug">@kai</span>
    <Tabs className="flex flex-col gap-6" value={scene.tab}>
      <TabsList className="w-fit">
        <TabsIndicator />
        <TabsTrigger tabIndex={-1} value="components">
          Components
        </TabsTrigger>
        <TabsTrigger tabIndex={-1} value="references">
          References
        </TabsTrigger>
      </TabsList>
      {scene.tab === "references" ? (
        <ReferencesPanel build={scene.build} />
      ) : (
        <ComponentsPanel visibility={scene.visibility} />
      )}
    </Tabs>
  </div>
);

const ComponentPage = ({ live }: { live: boolean }) => (
  <div className="flex w-full flex-col gap-8 p-8">
    <div className="flex flex-col gap-2">
      <span className="text-3xl leading-snug">{NAME}</span>
      <p className="text-muted-foreground text-sm">
        by <span className="underline">@kai</span>
      </p>
      <ul className="flex flex-wrap gap-1.5">
        <li>
          <Badge variant="outline">player</Badge>
        </li>
        <li>
          <Badge variant="outline">spring</Badge>
        </li>
      </ul>
    </div>
    <div className="bg-background aspect-video w-full overflow-hidden rounded-lg border">
      <div className="relative size-full bg-white">
        <PlayerCard
          live={live}
          style={{
            height: CARD.height,
            left: "50%",
            scale: 1.15,
            top: 30,
            translate: "-50% 0",
            width: CARD.width,
          }}
        />
      </div>
    </div>
  </div>
);

const ProfileBuildScene = ({ onLoop, playing }: SceneProps) => {
  const scene = useTimeline({ beats, initial, length: LENGTH, onLoop, playing, poster: 6000 });

  return (
    <DemoStage
      height={STAGE_HEIGHT}
      label="The References tab of a UICapsule profile, with the saved Springy mini player. Build with UICapsule is pressed, the agent builds it, and View component opens the Components tab, where it is listed as private. Make public is pressed, and its page shows the component running."
      width={STAGE_WIDTH}
    >
      <style>{inspectorCss}</style>
      <Window bar={<AddressBar url={urlFor(scene)} />}>
        <div
          className="text-foreground absolute top-0 left-0 origin-top-left"
          style={{ height: (STAGE_HEIGHT - 36) / PAGE_SCALE, scale: PAGE_SCALE, width: PAGE_WIDTH }}
        >
          <SiteHeader />
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={scene.page}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
              {scene.page === "profile" ? (
                <div className="-mt-20">
                  <Profile scene={scene} />
                </div>
              ) : (
                <ComponentPage live={playing} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <span className="absolute size-0" data-target="idle" style={{ left: 470, top: 350 }} />
        <Rest />
      </Window>
      <DemoCursor duration={scene.cursorMs} pressed={scene.pressed} target={scene.cursor} />
    </DemoStage>
  );
};

/** A saved reference on the profile: built by the UICapsule agent, published, made public. */
export const profileBuildDemo = { Scene: ProfileBuildScene, length: LENGTH };
