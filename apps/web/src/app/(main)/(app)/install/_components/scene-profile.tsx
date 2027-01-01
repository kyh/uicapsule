"use client";

import { EllipsisIcon, SearchIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Kbd } from "@repo/ui/components/kbd";
import { inspectorCss } from "@repo/inspector/styles";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { CopyStateIcon } from "@repo/ui/components/copy-button";
import { Logo } from "@repo/ui/components/logo";

import { BuildingDot } from "#/components/building-dot.tsx";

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
  page: "component" | "profile" | "reference";
  visibility: "changing" | "private" | "public";
}

const LENGTH = 19_600;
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
  move(700, "reference", 800),
  ...press(1700),
  { at: 1700 + PRESS_MS, set: { page: "reference" } },
  move(2200, "build", 600),
  ...press(3100),
  { at: 3100 + PRESS_MS, set: { build: "starting" } },
  { at: 3900, set: { build: "building" } },
  move(4100, "idle", 700),
  { at: 6400, set: { build: "built" } },
  move(6900, "view", 600),
  ...press(7800),
  { at: 7800 + PRESS_MS, set: { page: "profile" } },
  move(8700, "menu", 700),
  ...press(9700),
  { at: 9700 + PRESS_MS, set: { menu: true } },
  move(10_200, "publish", 400),
  ...press(11_000),
  { at: 11_000 + PRESS_MS, set: { menu: false, visibility: "changing" } },
  { at: 11_900, set: { visibility: "public" } },
  move(12_500, "page", 600),
  ...press(13_500),
  { at: 13_500 + PRESS_MS, set: { page: "component" } },
  move(13_800, "rest", 1000),
];

const paths = {
  component: PATH,
  profile: "/u/kai",
  reference: "/ui/ref_4f1c9a7e2b60d835",
} satisfies Record<ProfileScene["page"], string>;

const SiteHeader = () => (
  <div className="bg-background relative z-10 grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-b px-4">
    <div className="flex items-center justify-start">
      <Logo />
    </div>
    <div className="bg-muted flex h-9 w-75 items-center rounded-full px-3">
      <span className="flex grow items-center gap-1.5">
        <SearchIcon className="text-muted-foreground size-4" />
        <span className="cap-center text-muted-foreground text-sm">Search</span>
      </span>
      <Kbd variant="plain">⌘K</Kbd>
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

const Capture = ({ scale }: { scale: number }) => (
  <span
    className="uic-inspector flex size-full items-center justify-center bg-white"
    style={{ inset: "auto", position: "relative", zIndex: 0 }}
  >
    <Shot scale={scale} />
  </span>
);

const tags = (
  <span className="flex flex-wrap items-center gap-1">
    <Badge variant="secondary">player</Badge>
    <Badge variant="secondary">spring</Badge>
  </span>
);

const ReferenceCard = () => (
  <Card
    badge={<Badge variant="secondary">Reference</Badge>}
    media={
      <>
        <Capture scale={0.6} />
        <span className="absolute top-1/2 left-1/2 size-0" data-target="reference" />
      </>
    }
    menu={
      <Button aria-label="More" size="icon-xs" tabIndex={-1} variant="ghost">
        <EllipsisIcon />
      </Button>
    }
  >
    {tags}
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
          aria-label="More"
          data-target="menu"
          loading={visibility === "changing"}
          size="icon-xs"
          tabIndex={-1}
          variant="ghost"
        >
          <EllipsisIcon />
        </Button>
        {menu ? (
          <span className="bg-popover shadow-popup absolute right-0 bottom-7 z-10 flex w-40 flex-col rounded-md p-1 font-sans text-sm">
            <span className="px-2 py-1.5">Open preview</span>
            <span className="px-2 py-1.5">Open reference</span>
            <span className="px-2 py-1.5">Edit tags</span>
            <span className="px-2 py-1.5" data-target="publish">
              Make public
            </span>
            <span className="text-destructive px-2 py-1.5">Unpublish</span>
            <span className="text-destructive px-2 py-1.5">Delete reference</span>
          </span>
        ) : null}
      </span>
    }
  />
);

const Profile = ({ live, scene }: { live: boolean; scene: ProfileScene }) => (
  <div className="flex w-full flex-col">
    <span className="flex items-center justify-between border-b px-4 py-5">
      <span className="text-2xl leading-snug">@kai</span>
      <Button size="sm" tabIndex={-1} variant="outline">
        New reference
      </Button>
    </span>
    <div className="hatch flex h-100 items-start">
      <div className="w-1/2">
        {scene.build === "built" ? (
          <ComponentCard live={live} menu={scene.menu} visibility={scene.visibility} />
        ) : (
          <ReferenceCard />
        )}
      </div>
    </div>
  </div>
);

const ReferencePage = ({ build }: Pick<ProfileScene, "build">) => (
  <div className="flex h-99 w-full">
    <div className="flex w-85 shrink-0 flex-col border-r">
      <span className="flex flex-col gap-1 border-b p-4">
        <span className="text-muted-foreground text-xs font-medium">Reference</span>
        <span className="flex items-center gap-2">
          <span className="cap-center text-lg font-medium">{NAME}</span>
          {build === "building" ? <BuildingDot /> : null}
        </span>
      </span>
      <span className="flex h-39 flex-col gap-2 border-b p-4">
        <span className="text-muted-foreground text-xs font-medium">Build this</span>
        <span className="flex flex-wrap gap-1.25">
          <Button data-target="build" loading={build === "starting"} size="sm" tabIndex={-1}>
            Build with UIC agent
          </Button>
          <Button size="sm" tabIndex={-1} variant="outline">
            Build with your agent
            <span
              data-icon="inline-end"
              className="mr-[calc((var(--icon)---spacing(3))/2)] inline-flex"
            >
              <CopyStateIcon copied={false} size="sm" />
            </span>
          </Button>
        </span>
        {build === "building" ? <span className="pt-2 text-sm">Building</span> : null}
        {build === "built" ? (
          <>
            <span className="text-muted-foreground pt-2 text-xs">Built</span>
            <Button className="w-fit" data-target="view" size="sm" tabIndex={-1} variant="outline">
              View component
            </Button>
          </>
        ) : null}
      </span>
      <span className="flex flex-col gap-2 border-b p-4">
        <span className="text-muted-foreground text-xs font-medium">Tags</span>
        {tags}
      </span>
    </div>
    <div className="min-w-0 flex-1 p-6">
      <div className="size-full overflow-hidden rounded-lg border">
        <Capture scale={0.9} />
      </div>
    </div>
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
  const scene = useTimeline({ beats, initial, length: LENGTH, onLoop, playing, poster: 8400 });

  return (
    <DemoStage
      height={STAGE_HEIGHT}
      label="A UICapsule profile, with the saved Springy mini player among its cards. Its page opens, Build with UIC agent is pressed, and the agent builds it. Back on the profile the card is now the running component, private. Make public is picked from its menu, and its page shows the component running."
      width={STAGE_WIDTH}
    >
      <style>{inspectorCss}</style>
      <Window bar={<AddressBar url={`www.uicapsule.com${paths[scene.page]}`} />}>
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
              {scene.page === "profile" ? <Profile live={playing} scene={scene} /> : null}
              {scene.page === "reference" ? <ReferencePage build={scene.build} /> : null}
              {scene.page === "component" ? <ComponentPage live={playing} /> : null}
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
