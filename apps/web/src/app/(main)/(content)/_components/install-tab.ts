import { z } from "zod";

export const INSTALL_TABS = ["install", "download", "prompt"] as const;

export const installTabSchema = z.enum(INSTALL_TABS);

export type InstallTab = z.infer<typeof installTabSchema>;

export const INSTALL_TAB_COOKIE = "uicapsule-install-tab";

export const parseInstallTab = (value: string | undefined) => {
  const parsed = installTabSchema.safeParse(value);

  return parsed.success ? parsed.data : "install";
};
