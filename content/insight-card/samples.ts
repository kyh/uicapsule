import type { InsightClaim } from "./reading";

export interface InsightSample {
  headline: string;
  summary: string;
  claims: readonly InsightClaim[];
}

export const CHARACTER: InsightSample = {
  claims: [
    { evidence: ["created for Rex"], text: "Character Name Confirmed" },
    {
      evidence: ["his core identity, personality traits"],
      text: "Core Personality Traits Defined",
    },
    { evidence: ["voice profile", "communication style"], text: "Voice Profile Established" },
  ],
  headline: "Define Character Identity Before Implementation",
  summary:
    "A comprehensive character bible and voice profile was created for Rex, an AI assistant persona, establishing his core identity, personality traits, communication style, and behavioral guidelines before any hardware or technical implementation begins.",
};

export const RETENTION: InsightSample = {
  claims: [
    { evidence: ["import a file on day one"], text: "First Import Predicts Retention" },
    { evidence: ["skip the import step", "leave within a week"], text: "Skipping It Costs Users" },
    { text: "Pricing Is Not the Cause" },
  ],
  headline: "People Who Import Early Tend to Stay",
  summary:
    "New accounts that import a file on day one are still active after eight weeks far more often than the rest. Most people who skip the import step never open a second project and leave within a week.",
};

export const HANDOFF: InsightSample = {
  claims: [
    { evidence: ["two full days"], text: "Review Queue Is the Bottleneck" },
    { evidence: ["under an hour"], text: "The Work Itself Is Fast" },
    { evidence: ["share one reviewer"], text: "Reviewer Capacity Is Too Low" },
  ],
  headline: "Handoffs Wait on Review, Not on Work",
  summary:
    "A typical change takes under an hour to write but waits two full days for a first look. Both teams share one reviewer, so every request lands in the same queue and the oldest ones go stale.",
};
