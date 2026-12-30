import type { GenerateRequest } from "../lib/use-generation";
import type { SpreadsheetColumn } from "../spreadsheet";

export interface Person {
  id: string;
  profile?: string;
  name?: string;
  company?: string;
  role?: string;
  team?: string | null;
  email?: string;
  headcount?: number | null;
  joined?: string | null;
  hiring?: boolean;
  topics?: string[];
  summary?: string;
}

const FIRST_NAMES = [
  "Maya",
  "Theo",
  "Ines",
  "Kofi",
  "Priya",
  "Lars",
  "Amara",
  "Mateo",
  "Yuki",
  "Nadia",
  "Owen",
  "Leila",
];

const LAST_NAMES = [
  "Okafor",
  "Lindqvist",
  "Marchetti",
  "Tanaka",
  "Navarro",
  "Whitlock",
  "Haddad",
  "Sorensen",
  "Iyer",
  "Castellan",
  "Brandt",
];

const COMPANIES = [
  { domain: "northbeam.example", headcount: 240, name: "Northbeam Freight", trade: "freight" },
  { domain: "tidewell.example", headcount: 58, name: "Tidewell", trade: "tidal power" },
  { domain: "papercrane.example", headcount: 12, name: "Papercrane Studio", trade: "packaging" },
  { domain: "halden.example", headcount: 1900, name: "Halden Rail", trade: "rail signalling" },
  { domain: "orchardlabs.example", headcount: 86, name: "Orchard Labs", trade: "crop sensing" },
  { domain: "fieldnote.example", headcount: 31, name: "Fieldnote", trade: "site surveys" },
  { domain: "kilnworks.example", headcount: 410, name: "Kilnworks", trade: "ceramics" },
] as const;

const ROLES = [
  { role: "Head of Operations", team: "Operations", topics: ["Logistics", "Hiring"] },
  { role: "Staff Engineer", team: "Engineering", topics: ["Infrastructure", "Tooling"] },
  { role: "Design Lead", team: "Design", topics: ["Research", "Brand"] },
  { role: "VP Sales", team: "Sales", topics: ["Pricing", "Hiring"] },
  { role: "Product Manager", team: "Product", topics: ["Research", "Pricing"] },
] as const;

const TEAMS = ["Operations", "Engineering", "Design", "Sales", "Product"];
const TOPICS = ["Brand", "Hiring", "Infrastructure", "Logistics", "Pricing", "Research", "Tooling"];

const toOptions = (values: string[]) => values.map((value) => ({ label: value, value }));

const at = <T>(list: readonly [T, ...T[]] | readonly T[], index: number) =>
  list[index % list.length];

const slugify = (name: string) => name.toLowerCase().replaceAll(/\s+/gu, "-");

export const createPeople = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const name = `${at(FIRST_NAMES, index) ?? ""} ${at(LAST_NAMES, index * 3) ?? ""}`;

    return {
      company: at(COMPANIES, index * 5)?.name,
      id: `person-${index + 1}`,
      name,
      profile: `https://people.example/${slugify(name)}`,
    } satisfies Person;
  });

export const personColumns: SpreadsheetColumn<Person>[] = [
  {
    accessorKey: "name",
    header: "Name",
    id: "name",
    meta: { label: "Name", variant: "text" },
    minSize: 160,
    size: 170,
  },
  {
    accessorKey: "company",
    header: "Company",
    id: "company",
    meta: { label: "Company", variant: "text" },
    minSize: 140,
    size: 170,
  },
  {
    accessorKey: "role",
    header: "Role",
    id: "role",
    meta: { label: "Role", variant: "text" },
    minSize: 140,
    size: 180,
  },
  {
    accessorKey: "team",
    header: "Team",
    id: "team",
    meta: { label: "Team", options: toOptions(TEAMS), variant: "select" },
    minSize: 120,
    size: 140,
  },
  {
    accessorKey: "email",
    header: "Email",
    id: "email",
    meta: { label: "Email", variant: "text" },
    minSize: 180,
    size: 270,
  },
  {
    accessorKey: "headcount",
    header: "Company size",
    id: "headcount",
    meta: { label: "Company size", min: 0, step: 1, variant: "number" },
    minSize: 120,
    size: 160,
  },
  {
    accessorKey: "joined",
    header: "Joined",
    id: "joined",
    meta: { label: "Joined", variant: "date" },
    minSize: 120,
    size: 140,
  },
  {
    accessorKey: "topics",
    header: "Topics",
    id: "topics",
    meta: { label: "Topics", options: toOptions(TOPICS), variant: "multi-select" },
    minSize: 160,
    size: 210,
  },
  {
    accessorKey: "summary",
    header: "Summary",
    id: "summary",
    meta: { label: "Summary", variant: "long-text" },
    minSize: 200,
    size: 320,
  },
  {
    accessorKey: "hiring",
    header: "Hiring",
    id: "hiring",
    meta: { label: "Hiring", variant: "boolean" },
    minSize: 110,
    size: 110,
  },
  {
    accessorKey: "profile",
    header: "Profile",
    id: "profile",
    meta: { label: "Profile", variant: "url" },
    minSize: 200,
    size: 280,
  },
];

export const GENERATED_COLUMNS = [
  "company",
  "role",
  "team",
  "email",
  "headcount",
  "joined",
  "topics",
  "summary",
];

const seedOf = (text: string) => {
  let seed = 0;

  for (const character of text) {
    seed = (seed * 31 + (character.codePointAt(0) ?? 0)) % 100_003;
  }

  return seed;
};

const lookUp = ({ company: companyName, id, name = "" }: Person, columnId: string) => {
  const seed = seedOf(id);
  const company = COMPANIES.find((entry) => entry.name === companyName) ?? at(COMPANIES, seed);
  const job = at(ROLES, seed);

  if (!company || !job) {
    return null;
  }

  switch (columnId) {
    case "company": {
      return company.name;
    }

    case "role": {
      return job.role;
    }

    case "team": {
      return job.team;
    }

    case "email": {
      const [first = "hello", last] = name.toLowerCase().split(" ");

      return `${last === undefined ? first : `${first}.${last}`}@${company.domain}`;
    }

    case "headcount": {
      return company.headcount;
    }

    case "joined": {
      const month = String((seed % 12) + 1).padStart(2, "0");
      const day = String((seed % 27) + 1).padStart(2, "0");

      return `${2017 + (seed % 9)}-${month}-${day}`;
    }

    case "topics": {
      return [...job.topics];
    }

    case "summary": {
      return `Runs ${job.team.toLowerCase()} for a ${company.headcount.toLocaleString("en-US")}-person ${company.trade} company.`;
    }

    default: {
      return null;
    }
  }
};

const wait = async (delay: number, signal: AbortSignal) =>
  // oxlint-disable-next-line promise/avoid-new -- A timer has no promise form in browsers.
  await new Promise<null>((resolve, reject) => {
    const timeout = setTimeout(() => {
      resolve(null);
    }, delay);

    signal.addEventListener("abort", () => {
      clearTimeout(timeout);
      reject(new Error("Stopped"));
    });
  });

/** Stands in for a model call: waits, then answers from the sample data. */
export const generatePersonCell = async (
  { columnId, row, signal }: GenerateRequest<Person>,
  { delay, failureRate }: { delay: number; failureRate: number },
) => {
  await wait(delay * (0.6 + Math.random() * 0.8), signal);

  if (Math.random() * 100 < failureRate) {
    throw new Error("No match found");
  }

  return lookUp(row, columnId);
};
