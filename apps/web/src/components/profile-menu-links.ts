import { profilePath } from "@repo/contract/component/component-schema";

export type ProfileIcon =
  | "login"
  | "profile"
  | "settings"
  | "admin"
  | "mcp"
  | "extension"
  | "about"
  | "request"
  | "github"
  | "x";

export interface ProfileLink {
  readonly href: string;
  readonly label: string;
  readonly icon: ProfileIcon;
  readonly external?: true;
}

interface ProfileAccount {
  readonly username?: string | null;
  readonly role?: string | null;
}

const hasUsername = (username: string | null | undefined): username is string =>
  username !== undefined && username !== null && username !== "";

/**
 * The account menu's links, in sections the menu separates. Signed out it leads with Login;
 * signed in with the account's own pages. `signedIn` comes from the session cookie, so it can be
 * true before the account itself has loaded.
 */
export const profileSections = (account: ProfileAccount | undefined, signedIn: boolean) => {
  const accountLinks: ProfileLink[] = account
    ? [
        ...(hasUsername(account.username)
          ? [
              {
                href: profilePath(account.username),
                icon: "profile",
                label: "Your profile",
              } as const,
            ]
          : []),
        { href: "/settings", icon: "settings", label: "Settings" },
        ...(account.role === "admin"
          ? [{ href: "/admin", icon: "admin", label: "Admin" } as const]
          : []),
      ]
    : [{ href: "/auth/login", icon: "login", label: "Login" }];

  return [
    accountLinks,
    [
      { href: "/install/mcp", icon: "mcp", label: "MCP server" },
      { href: "/install/extension", icon: "extension", label: "Extension" },
    ],
    [
      { href: "/about", icon: "about", label: "About" },
      { href: signedIn ? "/references/new" : "/request", icon: "request", label: "Request" },
    ],
    [
      { external: true, href: "https://github.com/kyh/uicapsule", icon: "github", label: "GitHub" },
      { external: true, href: "https://x.com/kaiyuhsu", icon: "x", label: "Twitter" },
    ],
  ] satisfies ProfileLink[][];
};

/** How the menu names the signed-in account: its handle once claimed, else its name. */
export const accountHandle = (account: { username?: string | null; name: string }) =>
  hasUsername(account.username) ? `@${account.username}` : account.name;
