export const SKILLS_EXTENSION = "io.modelcontextprotocol/skills";

/** What is listed, and which skill a name opens, depends on the account asking, so no cache may share either between two. */
export const SKILL_CACHE_HINT = { cacheScope: "private", ttlMs: 5 * 60 * 1000 } as const;

/** A member's skill is paid work, open to that member alone, so no cache on the way keeps it. */
export const MEMBER_SKILL_CACHE_HINT = { cacheScope: "private", ttlMs: 0 } as const;

interface SkillFile {
  mimeType: string;
  path: string;
  text: string;
}

export interface Skill {
  description: string;
  files: SkillFile[];
  name: string;
}

/** The skills `/mcp` and the OpenAI plugin zip ship: exactly the folders in the repo's `skills/`, which `.claude/skills/` links to. `skills-lock.json` pins the third-party ones. Provenance lives in `skills/THIRD_PARTY.md`. */
export const REPO_SKILLS = [
  "animate",
  "animation-performance",
  "animation-vocabulary",
  "apple-design",
  "ask-sonner",
  "better-accessibility",
  "better-colors",
  "better-interface",
  "better-layout",
  "better-motion",
  "better-typography",
  "better-ui",
  "better-writing",
  "break",
  "break-ui",
  "build-design",
  "choreograph",
  "create-canvas",
  "emil-design-eng",
  "explain-interface",
  "extract-taste",
  "find-animation-opportunities",
  "fix-layout-shift",
  "frontend-design",
  "gestures",
  "improve-animations",
  "interface-review",
  "interrupt-ui",
  "mobile-native",
  "pick-ui-library",
  "prototype",
  "remove-animations",
  "review-animations",
  "state-machine",
  "unslop-ui",
  "variant",
  "vercel-composition-patterns",
  "vercel-react-best-practices",
  "viewport-audit",
  "visually-align",
] as const;

export const skillUri = (skill: Skill, path = "SKILL.md") => `skill://${skill.name}/${path}`;

const fileEntry = async (uri: string, text: string) => {
  const bytes = new TextEncoder().encode(text);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));

  return { digest: `sha256:${digest.toHex()}`, size: bytes.byteLength, uri };
};

const entryOf = async (skill: Skill) => ({
  frontmatter: { description: skill.description, name: skill.name },
  resources: await Promise.all(
    skill.files.map(async (file) => await fileEntry(skillUri(skill, file.path), file.text)),
  ),
  uri: skillUri(skill),
});

/** The skills as `skills/list` lists them: each SKILL.md's address, its frontmatter and every file's digest and size. */
export const skillCatalog = async (skills: Skill[]) => await Promise.all(skills.map(entryOf));
