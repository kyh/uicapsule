"use client";

import { EllipsisIcon, SearchIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { inspectorCss } from "@repo/inspector/styles";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Logo } from "@repo/ui/components/logo";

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
  menu: boolean;
  page: "component" | "profile";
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
  menu: false,
  page: "profile",
  visibility: "private",
};

const beats: Beat<ProfileScene>[] = [
  move(900, "build", 900),
  ...press(2100),
  { at: 2100 + PRESS_MS, set: { build: "starting" } },
  { at: 2900, set: { build: "building" } },
  move(3100, "idle", 700),
  { at: 5600, set: { build: "built" } },
  move(6500, "menu", 700),
  ...press(7500),
  { at: 7500 + PRESS_MS, set: { menu: true } },
  move(8000, "publish", 400),
  ...press(8800),
  { at: 8800 + PRESS_MS, set: { menu: false, visibility: "changing" } },
  { at: 9700, set: { visibility: "public" } },
  move(10_300, "page", 600),
  ...press(11_300),
  { at: 11_300 + PRESS_MS, set: { page: "component" } },
  move(11_600, "rest", 1000),
];

const urlFor = (scene: ProfileScene) =>
  scene.page === "component" ? `www.uicapsule.com${PATH}` : "www.uicapsule.com/u/kai";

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

const Card = ({
  badge,
  children,
  media,
  menu,
}: {
  badge: ReactNode;
  children?: ReactNode;
  media: ReactNode;
  menu: ReactNode;
}) => (
  <motion.div
    animate={{ opacity: 1 }}
    className="bg-background relative flex flex-col gap-3 p-4 shadow-[0_0_0_1px_var(--rule)]"
    initial={{ opacity: 0 }}
    transition={{ duration: 0.2, ease: EASE_OUT }}
  >
    <div className="relative h-40 overflow-hidden bg-white">{media}</div>
    <div className="flex min-h-6 items-center gap-2 font-mono text-xs">
      <span className="min-w-0 flex-1 truncate">{NAME}</span>
      {badge}
      {menu}
    </div>
    {children}
  </motion.div>
);

const ReferenceCard = ({ build }: { build: ProfileScene["build"] }) => (
  <Card
    badge={<Badge variant="secondary">Reference</Badge>}
    media={
      <span
        className="uic-inspector flex size-full items-center justify-center bg-white"
        style={{ inset: "auto", position: "relative", zIndex: 0 }}
      >
        <Shot scale={0.6} />
      </span>
    }
    menu={
      <Button size="icon-xs" tabIndex={-1} variant="ghost">
        <EllipsisIcon />
      </Button>
    }
  >
    <span className="text-muted-foreground truncate text-xs">
      {buildLabels[build]} · radio.example
    </span>
    <span className="flex flex-wrap items-center gap-1">
      <Badge variant="secondary">player</Badge>
      <Badge variant="secondary">spring</Badge>
    </span>
    {build === "built" ? (
      <Button className="w-fit" size="sm" tabIndex={-1} variant="outline">
        View component
      </Button>
    ) : null}
    {build === "none" || build === "starting" ? (
      <span className="flex flex-wrap gap-2">
        <Button data-target="build" loading={build === "starting"} size="sm" tabIndex={-1}>
          Build with UICapsule
        </Button>
        <Button size="sm" tabIndex={-1} variant="outline">
          Your agent
        </Button>
      </span>
    ) : null}
  </Card>
);

const ComponentCard = ({
  live,
  menu,
  visibility,
}: Pick<ProfileScene, "menu" | "visibility"> & { live: boolean }) => (
  <Card
    badge={visibility === "public" ? null : <Badge variant="outline">Private</Badge>}
    media={
      <>
        <PlayerCard
          live={live}
          style={{
            height: CARD.height,
            left: "50%",
            scale: 0.8,
            top: 5,
            translate: "-50% 0",
            width: CARD.width,
          }}
        />
        <span className="absolute top-1/2 left-1/2 size-0" data-target="page" />
      </>
    }
    menu={
      <span className="relative">
        <Button
          data-target="menu"
          loading={visibility === "changing"}
          size="icon-xs"
          tabIndex={-1}
          variant="ghost"
        >
          <EllipsisIcon />
        </Button>
        {menu ? (
          <span className="bg-popover shadow-popup absolute top-7 right-0 z-10 flex w-40 flex-col rounded-md p-1 font-sans text-sm">
            <span className="px-2 py-1.5">Open preview</span>
            <span className="px-2 py-1.5" data-target="publish">
              Make public
            </span>
            <span className="text-destructive px-2 py-1.5">Unpublish</span>
          </span>
        ) : null}
      </span>
    }
  />
);

const columnClassName = "flex w-1/2 flex-col gap-px";

const Profile = ({ live, scene }: { live: boolean; scene: ProfileScene }) => {
  const reference = <ReferenceCard key="reference" build={scene.build} />;
  const built = scene.build === "built";

  return (
    <div className="flex w-full flex-col">
      <span className="flex items-center justify-between border-b px-4 py-5">
        <span className="text-2xl leading-snug">@kai</span>
        <Button size="sm" tabIndex={-1} variant="outline">
          New reference
        </Button>
      </span>
      <div className="hatch flex h-100 items-start gap-px">
        <div className={columnClassName}>
          {built ? (
            <ComponentCard live={live} menu={scene.menu} visibility={scene.visibility} />
          ) : (
            reference
          )}
        </div>
        <div className={columnClassName}>{built ? reference : null}</div>
      </div>
    </div>
  );
};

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
      label="A UICapsule profile, with the saved Springy mini player among its cards. Build with UICapsule is pressed, the agent builds it, and the component lands first in the feed, private. Make public is picked from its menu, and its page shows the component running."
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
                <Profile live={playing} scene={scene} />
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
