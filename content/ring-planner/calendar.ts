export interface PlannerSpread {
  kind: "month" | "day";
  key: string;
  month: string;
}

const DAY_MS = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"];

const pad = (value: number) => String(value).padStart(2, "0");

export const formatTime = (minutes: number) =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const parseTime = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const total = hours * 60 + minutes;

  return Number.isFinite(total) ? total : -1;
};

const keyOf = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

const ordinal = (day: number) => {
  if (day > 3 && day < 21) {
    return `${day}th`;
  }

  return `${day}${["th", "st", "nd", "rd"][day % 10] ?? "th"}`;
};

const isoWeek = (time: number) => {
  const weekday = (new Date(time).getUTCDay() + 6) % 7;
  const thursday = time + (3 - weekday) * DAY_MS;
  const yearStart = Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1);

  return 1 + Math.floor((thursday - yearStart) / (7 * DAY_MS));
};

export const describeDay = (key: string) => {
  const time = Date.parse(`${key}T00:00:00Z`);
  const date = new Date(time);
  const month = MONTHS[date.getUTCMonth()] ?? "";
  const weekday = WEEKDAYS[date.getUTCDay()] ?? "";
  const dayOfYear = 1 + Math.round((time - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY_MS);

  return {
    dayOfYear,
    long: `${month} ${ordinal(date.getUTCDate())}, ${date.getUTCFullYear()}`,
    short: `${weekday.slice(0, 3)} ${date.getUTCDate()} ${month.slice(0, 3)}`,
    week: isoWeek(time),
    weekday,
  };
};

export const describeMonth = (key: string) => {
  const start = Date.parse(`${key}-01T00:00:00Z`);
  const date = new Date(start);
  const count = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();

  const days = Array.from({ length: count }, (_, index) => ({
    key: `${key}-${pad(index + 1)}`,
    number: index + 1,
  }));

  return {
    days,
    lead: (date.getUTCDay() + 6) % 7,
    name: MONTHS[date.getUTCMonth()] ?? "",
    weeks: [isoWeek(start), isoWeek(start + (count - 1) * DAY_MS)],
    year: date.getUTCFullYear(),
  };
};

/** One month opener followed by one spread per day, for `count` months from `first` (YYYY-MM). */
export const buildSpreads = (first: string, count: number) => {
  const start = new Date(Date.parse(`${first}-01T00:00:00Z`));

  return Array.from({ length: count }, (_, offset) =>
    keyOf(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1))).slice(0, 7),
  ).flatMap<PlannerSpread>((month) => [
    { key: month, kind: "month", month },
    ...describeMonth(month).days.map<PlannerSpread>((day) => ({
      key: day.key,
      kind: "day",
      month,
    })),
  ]);
};
