import type { CallToolResult } from "@modelcontextprotocol/server";
import sharp from "sharp";
import { z } from "zod";

const MAX_IMAGES = 6;

const MAX_WIDTH = 1200;

const TILE_RATIO = 1.5;

const resultSchema = z.object({
  structuredContent: z.object({
    files: z.array(z.object({ contentType: z.string(), url: z.url() })),
    kind: z.literal("reference"),
  }),
});

type Fetch = (url: string) => Promise<Response>;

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
 * The image blocks to add to `get_ui_details`'s answer for a reference: each screenshot, fetched and sent inline so
 * the agent sees it without opening a URL. A tall one comes in tiles. A file that can't be read is
 * skipped; its URL is still in the answer.
 */
export const referenceImageContent = async (
  result: Pick<CallToolResult, "structuredContent">,
  request: Fetch = fetch,
) => {
  const parsed = resultSchema.safeParse(result);

  if (!parsed.success) {
    return [];
  }

  const images = parsed.data.structuredContent.files.filter((file) =>
    file.contentType.startsWith("image/"),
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

  return tiles.map((tile) => ({
    data: tile.toString("base64"),
    mimeType: "image/webp",
    type: "image" as const,
  }));
};
