import type { Bloom } from "./sprites";

export type WorkKind = "3d" | "illustration" | "motion";

export type WorkFilter = WorkKind | "all";

export interface Work {
  bloom: Bloom;
  client: string;
  kind: WorkKind;
  note: string;
  title: string;
  year: string;
}

export const workKinds: { label: string; value: WorkFilter }[] = [
  { label: "All", value: "all" },
  { label: "Digital illustration", value: "illustration" },
  { label: "3D/Game assets", value: "3d" },
  { label: "Motion", value: "motion" },
];

export const defaultWorks: Work[] = [
  {
    bloom: "sunflower",
    client: "Maison Orle",
    kind: "illustration",
    note: "Forty pressed flowers redrawn after dark, one for each week the garden is shut.",
    title: "Night Herbarium",
    year: "2024",
  },
  {
    bloom: "poppy",
    client: "Petit Loup Games",
    kind: "3d",
    note: "Props, planters and one very tired snail for a game about running a greenhouse.",
    title: "Little Greenhouse",
    year: "2023",
  },
  {
    bloom: "cosmos",
    client: "Cinema Lune",
    kind: "motion",
    note: "An opening title where every credit falls off its stem and lands on the next.",
    title: "Loose Petals",
    year: "2023",
  },
  {
    bloom: "daisy",
    client: "Studio Verlaine",
    kind: "illustration",
    note: "Weather maps for a children's almanac, cut from four colours of paper.",
    title: "Paper Weather",
    year: "2022",
  },
  {
    bloom: "sunflower",
    client: "Petit Loup Games",
    kind: "3d",
    note: "A swarm of wind-up bees, rigged so each one flies a little crooked.",
    title: "Tin Bees",
    year: "2022",
  },
  {
    bloom: "poppy",
    client: "Cinema Lune",
    kind: "motion",
    note: "One poppy, opened over nine minutes, to play between two films.",
    title: "Slow Bloom",
    year: "2021",
  },
];
