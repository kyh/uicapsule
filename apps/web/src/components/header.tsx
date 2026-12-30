import { HeaderNav } from "#/components/header-nav.tsx";
import { ProfileSlot } from "#/components/profile-slot.tsx";
import { getSearchEntries } from "#/lib/references/component-data.ts";

export const Header = async ({ className }: { className?: string }) => (
  <HeaderNav
    className={className}
    searchEntries={await getSearchEntries()}
    profile={<ProfileSlot />}
  />
);
