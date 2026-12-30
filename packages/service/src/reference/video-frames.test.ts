import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BufferSource,
  BufferTarget,
  Quality,
  Output,
  VideoSample,
  VideoSampleSource,
  WebMOutputFormat,
} from "mediabunny";
import sharp from "sharp";

import { cutFrameSheets } from "./video-frames.ts";

const WIDTH = 160;

const HEIGHT = 90;

const FPS = 20;

const leftAt = (seconds: number) =>
  Math.round(Math.min(1, Math.max(0, (seconds - 3) / 0.4)) * (WIDTH - 40));

const picture = async (left: number) =>
  await sharp({ create: { background: "#000", channels: 4, height: HEIGHT, width: WIDTH } })
    .composite([
      {
        input: { create: { background: "#fff", channels: 4, height: 40, width: 40 } },
        left,
        top: 25,
      },
    ])
    .raw()
    .toBuffer();

const slidingSquare = async (seconds: number) => {
  const output = new Output({ format: new WebMOutputFormat(), target: new BufferTarget() });
  const source = new VideoSampleSource({ quality: new Quality("medium"), codec: "vp8" });
  output.addVideoTrack(source);
  await output.start();

  const addFrom: (index: number) => Promise<void> = async (index) => {
    if (index === seconds * FPS) {
      return;
    }

    const timestamp = index / FPS;

    const sample = new VideoSample(await picture(leftAt(timestamp)), {
      codedHeight: HEIGHT,
      codedWidth: WIDTH,
      duration: 1 / FPS,
      format: "RGBA",
      timestamp,
    });

    await source.add(sample);
    sample.close();
    await addFrom(index + 1);
  };

  await addFrom(0);
  await output.finalize();
  assert.ok(output.target.buffer);

  return output.target.buffer;
};

const brightness = async (sheet: Buffer, column: number, x: number) => {
  const pixel = await sharp(sheet)
    .extract({ height: 1, left: column * 390 + x, top: 26 + 108, width: 1 })
    .raw()
    .toBuffer();

  return pixel[0] ?? 0;
};

test("a video becomes an overview of the whole clip and a close-up of where it moves", async () => {
  const sheets = await cutFrameSheets(
    new BufferSource(await slidingSquare(6)),
    AbortSignal.timeout(20_000),
  );

  assert.ok(sheets !== null && sheets.moment !== null);

  const { height, width } = await sharp(sheets.overview).metadata();

  assert.deepEqual([width, height], [4 * 384 + 3 * 6, 4 * (216 + 26) + 3 * 6]);

  assert.ok((await brightness(sheets.overview, 0, 48)) > 200);
  assert.ok((await brightness(sheets.overview, 0, 336)) < 50);
  assert.ok((await brightness(sheets.moment, 0, 48)) > 200);
  assert.ok((await brightness(sheets.moment, 3, 48)) < 50);
});

test("a file that is no video is refused, and an aborted cut stops", async () => {
  await assert.rejects(
    cutFrameSheets(new BufferSource(Buffer.from("not a video")), AbortSignal.timeout(5000)),
  );
  await assert.rejects(
    cutFrameSheets(new BufferSource(await slidingSquare(1)), AbortSignal.abort()),
  );
});
