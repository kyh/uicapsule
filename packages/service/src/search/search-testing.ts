import { testSearchDatabase } from "@repo/db/search-testing";
import { searchStore } from "./search-store.ts";

export const testSearchStore = async () => searchStore(await testSearchDatabase());
