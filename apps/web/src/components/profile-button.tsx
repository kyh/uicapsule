"use client";

import { Fragment, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookCheckIcon,
  InboxIcon,
  LightbulbIcon,
  LogInIcon,
  LogOutIcon,
  MoonIcon,
  PlugIcon,
  PuzzleIcon,
  SettingsIcon,
  ShieldIcon,
  SunIcon,
  SunMoonIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/components/avatar";
import { Button } from "@repo/ui/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui/components/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Separator } from "@repo/ui/components/separator";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { cn } from "cn";

import { useMutation } from "@tanstack/react-query";
import { toast } from "@repo/ui/components/toast";
import { authClient } from "#/lib/auth-client.ts";
import { useSessionCheck } from "#/lib/use-session-check.ts";
import { accountHandle, profileSections } from "./profile-menu-links.ts";
import type { ProfileIcon, ProfileLink } from "./profile-menu-links.ts";

const GithubIcon = (props: ComponentProps<"svg">) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const XLogoIcon = (props: ComponentProps<"svg">) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const ICONS = {
  about: BookCheckIcon,
  admin: ShieldIcon,
  extension: PuzzleIcon,
  github: GithubIcon,
  login: LogInIcon,
  mcp: PlugIcon,
  profile: InboxIcon,
  request: LightbulbIcon,
  settings: SettingsIcon,
  x: XLogoIcon,
} satisfies Record<ProfileIcon, (props: ComponentProps<"svg">) => ReactNode>;

const iconClassName =
  "text-muted-foreground size-4 transition group-hover:text-foreground group-focus:text-foreground";

const THEMES = [
  { Icon: SunMoonIcon, label: "System theme", value: "system" },
  { Icon: SunIcon, label: "Light theme", value: "light" },
  { Icon: MoonIcon, label: "Dark theme", value: "dark" },
] as const;

type SessionUser = NonNullable<ReturnType<typeof authClient.useSession>["data"]>["user"];

const LinkIcon = ({ icon }: { icon: ProfileIcon }) => {
  const Icon = ICONS[icon];

  return <Icon aria-hidden="true" className={iconClassName} />;
};

const linkProps = (link: ProfileLink) =>
  link.external === true
    ? { href: link.href, rel: "noreferrer", target: "_blank" }
    : { href: link.href };

const Identity = ({ user }: { user: SessionUser }) => (
  <div className="flex flex-col px-2 py-1.5 text-sm">
    <span className="truncate">{accountHandle(user)}</span>
    <span className="text-muted-foreground truncate text-xs">{user.email}</span>
  </div>
);

const themeSegmentClassName =
  "text-muted-foreground focus:text-foreground data-checked:bg-accent data-checked:text-foreground size-6 justify-center rounded-full p-0 *:data-[slot=dropdown-menu-radio-item-indicator]:hidden";

const MenuThemeRow = () => {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenuGroup className="flex items-center gap-2 px-2 py-1.5 text-sm">
      <DropdownMenuLabel className="text-foreground flex-1 p-0 text-sm font-normal">
        Theme
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={theme ?? "system"}
        onValueChange={(value: string) => {
          setTheme(value);
        }}
        className="bg-background flex items-center gap-0.5 rounded-full border"
      >
        {THEMES.map(({ value, label, Icon }) => (
          <DropdownMenuRadioItem
            key={value}
            value={value}
            aria-label={label}
            className={themeSegmentClassName}
          >
            <Icon aria-hidden="true" className="size-3 shrink-0" />
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
};

const DrawerThemeRow = () => {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
      <span className="flex-1">Theme</span>
      <Tabs value={theme ?? "system"} onValueChange={setTheme}>
        <TabsList
          aria-label="Theme"
          className="bg-background relative flex h-fit items-center gap-0.5 rounded-full border p-0"
        >
          <TabsIndicator className="bg-accent rounded-full" />
          {THEMES.map(({ value, label, Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              aria-label={label}
              className="text-muted-foreground data-active:text-foreground relative inline-flex size-6 items-center justify-center rounded-full p-0"
            >
              <Icon className="size-3 shrink-0" />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
};

interface ProfileMenuProps {
  user?: SessionUser;
  signedIn: boolean;
}

const useSignOut = () => {
  const router = useRouter();

  const signOut = useMutation({
    mutationFn: async () => await authClient.signOut(),
    networkMode: "always",
    onError: () => {
      toast.error("You're still signed in. Try signing out again.");
    },
    onSuccess: () => {
      router.refresh();
    },
  });

  return () => {
    signOut.mutate();
  };
};

const AccountAvatar = ({ user }: { user?: SessionUser }) => (
  <Avatar className="size-8">
    {user?.image !== undefined && user.image !== null && user.image !== "" && (
      <AvatarImage src={user.image} alt="" />
    )}
    <AvatarFallback>
      {user ? (user.name || user.email).slice(0, 2).toUpperCase() : "UI"}
    </AvatarFallback>
  </Avatar>
);

const DesktopMenu = ({ user, signedIn }: ProfileMenuProps) => {
  const signOut = useSignOut();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        render={<Button variant="ghost" size="icon" className="max-sm:hidden" />}
      >
        <AccountAvatar user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {user && <Identity user={user} />}
        {profileSections(user, signedIn).map((section, index) => (
          <Fragment key={section[0]?.href}>
            {(index > 0 || user) && <DropdownMenuSeparator />}
            {section.map((link) => (
              <DropdownMenuLinkItem
                key={link.href}
                closeOnClick
                className="group"
                render={<Link {...linkProps(link)} />}
              >
                <LinkIcon icon={link.icon} />
                {link.label}
              </DropdownMenuLinkItem>
            ))}
          </Fragment>
        ))}
        <DropdownMenuSeparator />
        <MenuThemeRow />
        {user && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="group" onClick={signOut}>
              <LogOutIcon aria-hidden="true" className={iconClassName} />
              Sign out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const drawerRowClassName = "group flex w-full items-center gap-2 px-2 py-1.5 text-sm";

const MobileDrawer = ({ user, signedIn }: ProfileMenuProps) => {
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger
        aria-label="Account menu"
        render={<Button variant="ghost" size="icon" className="sm:hidden" />}
      >
        <AccountAvatar user={user} />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="sr-only">
          <DrawerTitle>Account</DrawerTitle>
          <DrawerDescription>Your account, the site and its theme</DrawerDescription>
        </DrawerHeader>
        <nav aria-label="Account" className="flex flex-col">
          {user && <Identity user={user} />}
          {profileSections(user, signedIn).map((section, index) => (
            <Fragment key={section[0]?.href}>
              {(index > 0 || user) && <Separator className="my-1" />}
              {section.map((link) => (
                <Link
                  key={link.href}
                  {...linkProps(link)}
                  className={drawerRowClassName}
                  onClick={close}
                >
                  <LinkIcon icon={link.icon} />
                  {link.label}
                </Link>
              ))}
            </Fragment>
          ))}
          <Separator className="my-1" />
          <DrawerThemeRow />
          {user && (
            <>
              <Separator className="my-1" />
              <button
                type="button"
                className={cn(drawerRowClassName, "text-left")}
                onClick={() => {
                  close();
                  signOut();
                }}
              >
                <LogOutIcon aria-hidden="true" className={iconClassName} />
                Sign out
              </button>
            </>
          )}
        </nav>
      </DrawerContent>
    </Drawer>
  );
};

const ProfileMenu = (props: ProfileMenuProps) => (
  <>
    <DesktopMenu {...props} />
    <MobileDrawer {...props} />
  </>
);

const SignedInProfileMenu = () => {
  const { data: session, signedOut } = useSessionCheck();

  return <ProfileMenu user={session?.user} signedIn={!signedOut} />;
};

/** The account menu: a dropdown menu from `sm` up, a drawer below it. */
export const ProfileButton = ({ signedIn }: { signedIn: boolean }) =>
  signedIn ? <SignedInProfileMenu /> : <ProfileMenu signedIn={false} />;
