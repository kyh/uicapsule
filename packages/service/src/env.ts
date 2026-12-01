import { z } from "zod";

const optionalText = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();

    return trimmed === "" ? undefined : trimmed;
  });

const origin = optionalText.pipe(
  z
    .url({ protocol: /^https?$/u })
    .transform((url) => new URL(url).origin)
    .optional(),
);

const configSchema = z.object({
  AUTH_EMAIL_FROM: optionalText,

  BETTER_AUTH_SECRET: optionalText,
  BETTER_AUTH_URL: origin,

  GITHUB_ISSUES_TOKEN: optionalText,

  RESEND_API_KEY: optionalText,
});

const platformSchema = z.object({
  NODE_ENV: optionalText,
  VERCEL: optionalText,
  VERCEL_BRANCH_URL: optionalText,
  VERCEL_ENV: optionalText,
  VERCEL_PROJECT_PRODUCTION_URL: optionalText,
  VERCEL_URL: optionalText,
});

const envSchema = z.object({ ...configSchema.shape, ...platformSchema.shape });

export const ENV_KEYS = configSchema.keyof().options;

export const PLATFORM_ENV_KEYS = platformSchema.keyof().options;

export const parseEnv = (source: NodeJS.ProcessEnv) => envSchema.parse(source);

export type Env = ReturnType<typeof parseEnv>;

export const env = parseEnv(process.env);
