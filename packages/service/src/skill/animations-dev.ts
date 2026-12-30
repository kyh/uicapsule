import { z } from "zod";

import { askMaker, filePathSchema, skillNameSchema, textFile } from "./maker.ts";

const INSTALL_URL = "https://animations.dev/api/install";

const skillsSchema = z
  .object({
    skills: z.array(
      z.object({
        files: z.array(
          z.object({
            content: z.string(),
            encoding: z.literal("base64").optional(),
            name: filePathSchema,
          }),
        ),
        name: skillNameSchema,
      }),
    ),
  })
  .transform(({ skills }) =>
    skills.map(({ files, name }) => ({
      files: files.flatMap(({ content, encoding, name: path }) =>
        encoding === "base64" ? textFile(path, content) : [{ path, text: content }],
      ),
      name,
    })),
  );

/** The animations.dev course's skills for one member, as `npx @animationsdev/install` gets them. */
export const readAnimationsDev = async (token: string, url = INSTALL_URL) =>
  await askMaker(url, token, skillsSchema);
