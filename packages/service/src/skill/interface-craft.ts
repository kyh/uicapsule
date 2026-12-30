import { z } from "zod";

import { askMaker, filePathSchema, skillNameSchema, textFile } from "./maker.ts";

const MEMBERS_URL = "https://www.interfacecraft.dev/api/skills/members";

const skillsSchema = z
  .object({
    skills: z.array(
      z.object({
        files: z.array(z.object({ content: z.base64(), path: filePathSchema })),
        name: skillNameSchema,
      }),
    ),
  })
  .transform(({ skills }) =>
    skills.map(({ files, name }) => ({
      files: files.flatMap(({ content, path }) => textFile(path, content)),
      name,
    })),
  );

/** Interface Craft's skills for one member, as `npx @interfacecraft/install` gets them. */
export const readInterfaceCraft = async (token: string, url = MEMBERS_URL) =>
  await askMaker(url, token, skillsSchema);
