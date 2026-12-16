import { testSearchDatabase } from "@repo/db/search-testing";
import { searchStore } from "./search.ts";

export const testSearchStore = async () => searchStore(await testSearchDatabase());
