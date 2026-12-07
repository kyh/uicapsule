import { arcAnimations } from "./families/arc-rings";
import { barAnimations, waveAnimations } from "./families/bars";
import { globeAnimations } from "./families/globe";
import { circleAnimations, squareAnimations } from "./families/grid";
import { noiseAnimations } from "./families/noise-rings";
import { pixelAnimations } from "./families/pixel";

export interface LoaderState {
  id: string;
  caption: string;
  verb: string;
}

const STATES = {
  analyze: { caption: "Deep reading", verb: "analyzing" },
  assemble: { caption: "Putting a result together", verb: "assembling" },
  await: { caption: "Waiting on your approval", verb: "waiting" },
  cascade: { caption: "Rows drop in turn", verb: "loading" },
  chase: { caption: "A light laps the edge", verb: "loading" },
  checker: { caption: "Alternating squares", verb: "loading" },
  compact: { caption: "Compacting context", verb: "compacting" },
  corners: { caption: "Corners in, center out", verb: "loading" },
  crosshair: { caption: "Locking on", verb: "targeting" },
  decide: { caption: "Settling on an answer", verb: "deciding" },
  default: { caption: "Diagonal sweep", verb: "loading" },
  diamond: { caption: "Diamond ripple", verb: "loading" },
  edit: { caption: "Editing a file", verb: "editing" },
  frame: { caption: "The border breathes", verb: "loading" },
  heart: { caption: "A heartbeat", verb: "waiting" },
  idle: { caption: "Idle, waiting", verb: "idling" },
  listen: { caption: "Listening", verb: "listening" },
  load: { caption: "Loading", verb: "loading" },
  parallel: { caption: "Parallel tool calls", verb: "multitasking" },
  ping: { caption: "Calling a tool", verb: "calling" },
  plan: { caption: "Working through a plan", verb: "planning" },
  ponder: { caption: "Turning it over", verb: "pondering" },
  process: { caption: "Processing", verb: "processing" },
  pulse: { caption: "All at once", verb: "loading" },
  radar: { caption: "Radar sweep", verb: "scanning" },
  rain: { caption: "Falling pixels", verb: "loading" },
  read: { caption: "Reading a file", verb: "reading" },
  reason: { caption: "Reasoning it out", verb: "reasoning" },
  respond: { caption: "Responding", verb: "responding" },
  ripple: { caption: "Rings from the center", verb: "loading" },
  run: { caption: "Running a task", verb: "running" },
  saltire: { caption: "An X spreads out", verb: "loading" },
  scan: { caption: "Line by line", verb: "scanning" },
  search: { caption: "Searching", verb: "searching" },
  snake: { caption: "A path winds through", verb: "loading" },
  spiral: { caption: "Spiraling out", verb: "loading" },
  star: { caption: "Starburst", verb: "loading" },
  stream: { caption: "Streaming output", verb: "streaming" },
  think: { caption: "Thinking", verb: "thinking" },
  transfer: { caption: "Moving data", verb: "transferring" },
  upload: { caption: "Uploading", verb: "uploading" },
  vortex: { caption: "Pulled into a vortex", verb: "loading" },
  voice: { caption: "Voice input", verb: "listening" },
  wave: { caption: "Left-to-right wave", verb: "loading" },
  work: { caption: "Working on a task", verb: "working" },
  write: { caption: "Writing a file", verb: "writing" },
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
