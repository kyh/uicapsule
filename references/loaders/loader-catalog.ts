import { arcAnimations } from "./families/arc-rings";
import { cubeAnimations } from "./families/cube";
import { barAnimations, waveAnimations } from "./families/bars";
import { globeAnimations } from "./families/globe";
import { circleAnimations, squareAnimations } from "./families/grid";
import { noiseAnimations } from "./families/noise-rings";
import { pixelAnimations } from "./families/pixel";

export interface LoaderState {
  id: string;
  caption: string;
}

const STATES = {
  analyze: { caption: "Deep reading" },
  assemble: { caption: "Putting a result together" },
  await: { caption: "Waiting on your approval" },
  cascade: { caption: "Rows drop in turn" },
  chase: { caption: "A light laps the edge" },
  checker: { caption: "Alternating squares" },
  compact: { caption: "Compacting context" },
  corners: { caption: "Corners in, center out" },
  crosshair: { caption: "Locking on" },
  decide: { caption: "Settling on an answer" },
  default: { caption: "Diagonal sweep" },
  diamond: { caption: "Diamond ripple" },
  edit: { caption: "Editing a file" },
  frame: { caption: "The border breathes" },
  heart: { caption: "A heartbeat" },
  idle: { caption: "Idle, waiting" },
  listen: { caption: "Listening" },
  load: { caption: "Loading" },
  parallel: { caption: "Parallel tool calls" },
  ping: { caption: "Calling a tool" },
  plan: { caption: "Working through a plan" },
  ponder: { caption: "Turning it over" },
  process: { caption: "Processing" },
  pulse: { caption: "All at once" },
  radar: { caption: "Radar sweep" },
  rain: { caption: "Falling pixels" },
  read: { caption: "Reading a file" },
  reason: { caption: "Reasoning it out" },
  respond: { caption: "Responding" },
  ripple: { caption: "Rings from the center" },
  run: { caption: "Running a task" },
  saltire: { caption: "An X spreads out" },
  scan: { caption: "Line by line" },
  search: { caption: "Searching" },
  snake: { caption: "A path winds through" },
  spiral: { caption: "Spiraling out" },
  star: { caption: "Starburst" },
  stream: { caption: "Streaming output" },
  think: { caption: "Thinking" },
  transfer: { caption: "Moving data" },
  upload: { caption: "Uploading" },
  vortex: { caption: "Pulled into a vortex" },
  voice: { caption: "Voice input" },
  wave: { caption: "Left-to-right wave" },
  work: { caption: "Working on a task" },
  write: { caption: "Writing a file" },
} satisfies Record<string, Omit<LoaderState, "id">>;

const toStates = (ids: readonly (keyof typeof STATES)[]) =>
  ids.map<LoaderState>((id) => ({ id, ...STATES[id] }));

export const loaderFamilies = [
  {
    animations: toStates(globeAnimations),
    description: "A sphere of dots with depth",
    dimension: "2.5D",
    id: "globe",
    name: "Globe",
  },
  {
    animations: toStates(cubeAnimations),
    description: "A puzzle cube turning its layers",
    dimension: "2.5D",
    id: "cube",
    name: "Cube",
  },
  {
    animations: toStates(squareAnimations),
    description: "A flat square of dots",
    dimension: "2D",
    id: "square",
    name: "Square",
  },
  {
    animations: toStates(circleAnimations),
    description: "A flat disc of dots",
    dimension: "2D",
    id: "circle",
    name: "Circle",
  },
  {
    animations: toStates(noiseAnimations),
    description: "Concentric rings warped by noise",
    dimension: "2D",
    id: "noise",
    name: "Noise",
  },
  {
    animations: toStates(arcAnimations),
    description: "Rings broken into arcs",
    dimension: "2D",
    id: "arc",
    name: "Arc",
  },
  {
    animations: toStates(barAnimations),
    description: "A fence of bars around a circle",
    dimension: "2D",
    id: "bar",
    name: "Bar",
  },
  {
    animations: toStates(waveAnimations),
    description: "A row of upright bars",
    dimension: "2D",
    id: "wave",
    name: "Wave",
  },
  {
    animations: toStates(pixelAnimations),
    description: "A dot-matrix of glowing pixels",
    dimension: "2D",
    id: "pixel",
    name: "Pixel",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  description: string;
  dimension: "2.5D" | "2D";
  animations: readonly LoaderState[];
}[];

export type LoaderFamilyId = (typeof loaderFamilies)[number]["id"];

export type LoaderDimension = (typeof loaderFamilies)[number]["dimension"];
