import type { CallToolResult } from "@modelcontextprotocol/server";
import { videoSheetsAt } from "@repo/service/reference/video-sheets";
import sharp from "sharp";
import { z } from "zod";

const MAX_IMAGES = 6;

const MAX_VIDEOS = 3;

const MAX_WIDTH = 1200;

const TILE_RATIO = 1.5;

const resultSchema = z.object({
  structuredContent: z.object({
    files: z.array(z.object({ contentType: z.string(), url: z.url() })),
    kind: z.literal("capture"),
  }),
});

type Fetch = (url: string) => Promise<Response>;

type Sheets = (url: string) => Promise<{ moment: Buffer | null; overview: Buffer } | null>;

const SHEET_NOTE =
  "read left to right, then down, each frame under its time in the clip in seconds. Work out the motion from them: what moves, in what order, for how long and how it eases.";

const imageBlock = (image: Buffer, mimeType: string) => ({
  data: image.toString("base64"),
  mimeType,
  type: "image" as const,
});

const textBlock = (text: string) => ({ text, type: "text" as const });

const videoContent = async (url: string, sheets: Sheets) => {
  const cut = await sheets(url);

  if (cut === null) {
    return [];
  }

  const { moment, overview } = cut;

  const blocks = [
    textBlock(`Frames across the whole of ${url}, ${SHEET_NOTE}`),
    imageBlock(overview, "image/jpeg"),
  ];

  return moment === null
    ? blocks
    : [
        ...blocks,
        textBlock("Its busiest moment, frames about 0.05s apart, read the same way:"),
        imageBlock(moment, "image/jpeg"),
      ];
};

const imageTiles = async (bytes: Buffer, room: number) => {
  const { height, width } = await sharp(bytes, { animated: false }).metadata();

  if (width === 0 || height === 0 || room <= 0) {
    return [];
  }

  const tileHeight = Math.max(1, Math.round(width * TILE_RATIO));

  const tops = Array.from(
    { length: Math.ceil(height / tileHeight) },
    (_, index) => index * tileHeight,
  );

  return await Promise.all(
    tops.slice(0, room).map(
      async (top) =>
        await sharp(bytes, { animated: false })
          .extract({ height: Math.min(tileHeight, height - top), left: 0, top, width })
          .resize({ width: Math.min(width, MAX_WIDTH), withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer(),
    ),
  );
};

/**
 * The blocks to add to `get_ui_details`'s answer for a reference, so the agent sees it without
 * opening a URL: each screenshot, a tall one in tiles, then each video as sheets of timed frames,
 * since an agent can't play one. A file that can't be read is skipped; its URL is still in the answer.
 */
export const referenceImageContent = async (
  result: Pick<CallToolResult, "structuredContent">,
  { request = fetch, sheets = videoSheetsAt }: { request?: Fetch; sheets?: Sheets } = {},
) => {
  const parsed = resultSchema.safeParse(result);

  if (!parsed.success) {
    return [];
  }

  const { files } = parsed.data.structuredContent;
  const images = files.filter((file) => file.contentType.startsWith("image/"));
  const videos = files.filter((file) => file.contentType.startsWith("video/"));

  const watched = Promise.all(
    videos.slice(0, MAX_VIDEOS).map(async ({ url }) => await videoContent(url, sheets)),
  );

  const tiles: Buffer[] = [];

  const collect: (index: number) => Promise<void> = async (index) => {
    const file = images[index];

    if (file === undefined || tiles.length >= MAX_IMAGES) {
      return;
    }

    try {
      const response = await request(file.url);

      if (response.ok) {
        tiles.push(
          ...(await imageTiles(
            Buffer.from(await response.arrayBuffer()),
            MAX_IMAGES - tiles.length,
          )),
        );
      }
    } catch (error) {
      console.error("[mcp] reference image unreadable", file.url, error);
    }

    await collect(index + 1);
  };

  await collect(0);

  const motion = await watched;

  return [...tiles.map((tile) => imageBlock(tile, "image/webp")), ...motion.flat()];
};
