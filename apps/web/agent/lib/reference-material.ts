import type { agentSessionReference } from "@repo/service/agent-build/agent-build";
import { REFERENCE_MATERIAL_DIR } from "@repo/service/agent-build/agent-build";
import type { SandboxSession } from "eve/sandbox";

/** Everything saved with the reference an agent session builds, as `agentSessionReference` reads it. */
export type ReferenceMaterial = Extract<
  Awaited<ReturnType<typeof agentSessionReference>>,
  { state: "building" }
>["material"];

/** The file that marks a sandbox's reference material as complete: written last. */
export const MATERIAL_MARKER = `${REFERENCE_MATERIAL_DIR}/reference.json`;

const filePath = (name: string) => `${REFERENCE_MATERIAL_DIR}/files/${name}`;

const section = (title: string, body: string) => `## ${title}\n\n${body.trim()}\n`;

const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

const whereItGoes = ({ owner, reference, target }: ReferenceMaterial) =>
  target === "repository"
    ? `\`repository\`: an admin's reference. Build it into the repository, open a pull request, and record it with \`report-pull-request\` (referenceId \`${reference.id}\`).`
    : `\`account\`: publish it, private, into ${owner?.username ?? "its owner"}'s account with \`start-publish\`, \`get-upload-urls\` and \`publish-component\` (referenceId \`${reference.id}\`).`;

const fileLine = (file: ReferenceMaterial["reference"]["files"][number], failed: Set<string>) =>
  failed.has(file.name)
    ? `\`files/${file.name}\` (${file.contentType}): could not be downloaded; its URL is in reference.json`
    : `\`files/${file.name}\` (${file.contentType})`;

const postLines = ({
  media,
  site,
  text,
  title,
  url,
}: NonNullable<ReferenceMaterial["reference"]["post"]>) => {
  const lines = [`${site === "x" ? "Post" : "Page"}: ${url}`];

  if (title !== "") {
    lines.push(`Title: ${title}`);
  }

  if (text !== "") {
    lines.push(text);
  }

  if (media.length > 0) {
    lines.push(
      `Its media (\`post.media\` in reference.json): ${media.length} ${media.length === 1 ? "item" : "items"}, most already among the files.`,
    );
  }

  return lines.join("\n\n");
};

/**
 * `reference.md`: the brief the agent starts from. It names every other file in the folder;
 * `reference.json` keeps every field as the service returned it, including any this page leaves out.
 */
export const referenceBrief = (material: ReferenceMaterial, failed: readonly string[] = []) => {
  const { reference } = material;
  const missing = new Set(failed);

  const parts = [
    `# ${reference.name}\n\nReference \`${reference.id}\`, saved ${reference.createdAt}.\n`,
    section("Where it goes", whereItGoes(material)),
    section("Note", reference.description || "(none)"),
  ];

  if (reference.visualDescription !== null && reference.visualDescription !== "") {
    parts.push(
      section(
        "What it shows",
        `${reference.visualDescription}\n\nA vision model wrote this from the files. Trust the files and the note over it.`,
      ),
    );
  }

  if (reference.tags.length > 0) {
    parts.push(section("Tags", reference.tags.join(", ")));
  }

  if (reference.author) {
    parts.push(
      section(
        "Made by",
        reference.author.url
          ? `${reference.author.name || reference.author.url} (${reference.author.url})`
          : reference.author.name,
      ),
    );
  }

  if (reference.links.length > 0) {
    parts.push(section("Links", list(reference.links)));
  }

  if (reference.post) {
    parts.push(section("What the page said", postLines(reference.post)));
  }

  if (reference.source) {
    const { html, selector, spec, url } = reference.source;
    const lines = [`Page: ${url}`];

    if (selector !== null && selector !== "") {
      lines.push(`Picked element: \`${selector}\``);
    }

    if (html !== null && html !== "") {
      lines.push("Its HTML: `element.html`");
    }

    if (spec) {
      lines.push(
        "Its spec: `spec.json`, the computed styles of it and its children, the rules that change it on hover, focus or press, its keyframes, custom properties and fonts. Match these values: they are what the page rendered.",
      );
    }

    parts.push(section("Source", lines.join("\n\n")));
  }

  parts.push(
    section(
      "Files",
      reference.files.length > 0
        ? `${list(reference.files.map((file) => fileLine(file, missing)))}\n\nLook at every one before you plan. Read an image with \`read_file\`; one over 3 MiB or 8000 pixels a side won't show, so scale or crop it with ffmpeg first. For a video, extract frames with ffmpeg and read them.`
        : "None: work from the note, the links and the source page.",
    ),
  );

  return parts.join("\n");
};

/** The text files of a sandbox's reference material, `reference.json` last. */
export const materialTextFiles = (material: ReferenceMaterial, failed: readonly string[] = []) => {
  const { source } = material.reference;

  const files = [
    { content: referenceBrief(material, failed), path: `${REFERENCE_MATERIAL_DIR}/reference.md` },
  ];

  if (source?.html !== null && source?.html !== undefined && source.html !== "") {
    files.push({ content: source.html, path: `${REFERENCE_MATERIAL_DIR}/element.html` });
  }

  if (source?.spec) {
    files.push({
      content: `${JSON.stringify(source.spec, null, 2)}\n`,
      path: `${REFERENCE_MATERIAL_DIR}/spec.json`,
    });
  }

  files.push({ content: `${JSON.stringify(material, null, 2)}\n`, path: MATERIAL_MARKER });

  return files;
};

type MaterialSandbox = Pick<SandboxSession, "writeFile" | "writeTextFile">;

const DOWNLOAD_TIMEOUT_MS = 120_000;

const download = async (sandbox: MaterialSandbox, url: string, path: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });

  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}`);
  }

  await sandbox.writeFile({ content: response.body, path });
};

/**
 * Writes a reference's material into the sandbox: its files streamed from storage into `files/`,
 * then the brief, the element's HTML and spec, and `reference.json`. A file that fails to download
 * is named in the brief instead of failing the build.
 */
export const writeReferenceMaterial = async (
  sandbox: MaterialSandbox,
  material: ReferenceMaterial,
) => {
  const { files } = material.reference;

  const results = await Promise.allSettled(
    files.map(async (file) => {
      await download(sandbox, file.url, filePath(file.name));
    }),
  );

  const failed = files.flatMap((file, index) => {
    const result = results[index];

    if (result?.status !== "rejected") {
      return [];
    }

    console.error("[reference-material] download failed", file.name, result.reason);

    return [file.name];
  });

  const texts = materialTextFiles(material, failed);
  const marker = texts.pop();

  await Promise.all(
    texts.map(async (file) => {
      await sandbox.writeTextFile(file);
    }),
  );

  if (marker) {
    await sandbox.writeTextFile(marker);
  }

  return { failed, files: files.length };
};
