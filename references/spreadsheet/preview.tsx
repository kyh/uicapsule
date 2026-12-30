"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Toaster } from "sonner";

import { createPeople, GENERATED_COLUMNS, generatePersonCell, personColumns } from "./demo/people";
import type { Person } from "./demo/people";
import type { GenerationOptions } from "./lib/use-generation";
import { Spreadsheet } from "./spreadsheet";

export const controls = {
  rows: {
    default: 50,
    group: "Table",
    label: "Rows",
    max: 10_000,
    min: 1,
    step: 1,
    type: "number",
  },
  rowNumbers: { default: true, group: "Table", label: "Row numbers", type: "boolean" },
  rowActions: { default: true, group: "Table", label: "Row actions", type: "boolean" },
  statusBar: { default: true, group: "Table", label: "Status bar", type: "boolean" },
  enrichDelay: {
    default: 900,
    group: "Enrich",
    label: "Delay per cell (ms)",
    max: 3000,
    min: 100,
    step: 50,
    type: "number",
  },
  concurrency: {
    default: 6,
    group: "Enrich",
    label: "Cells at once",
    max: 24,
    min: 1,
    step: 1,
    type: "number",
  },
  failureRate: {
    default: 0,
    group: "Enrich",
    label: "Failures (%)",
    max: 100,
    min: 0,
    step: 5,
    type: "number",
  },
  placeholder: { default: "Generating...", group: "Enrich", label: "Placeholder", type: "text" },
  enrichLabel: { default: "Enrich", group: "Enrich", label: "Enrich label", type: "text" },
  selectionColor: { default: "#3b82f6", group: "Color", label: "Selection", type: "color" },
  accentColor: { default: "#f66b2c", group: "Color", label: "Suggestions", type: "color" },
} as const;

interface PreviewProps {
  accentColor: string;
  concurrency: number;
  enrichDelay: number;
  enrichLabel: string;
  failureRate: number;
  placeholder: string;
  rowActions: boolean;
  rowNumbers: boolean;
  rows: number;
  selectionColor: string;
  statusBar: boolean;
}

const createRow = () => ({ id: crypto.randomUUID() }) satisfies Person;

const getRowId = (person: Person) => person.id;

type SpreadsheetStyle = CSSProperties & Record<"--generated" | "--selection-tint", string>;

type Settings = Omit<PreviewProps, "rows">;

const People = ({ rows, settings }: { rows: number; settings: Settings }) => {
  const [people, setPeople] = useState<Person[]>(() => createPeople(rows));
  const { concurrency, enrichDelay, failureRate, placeholder } = settings;

  const generation = useMemo<GenerationOptions<Person>>(
    () => ({
      columns: GENERATED_COLUMNS,
      concurrency,
      generate: async (request) =>
        await generatePersonCell(request, { delay: enrichDelay, failureRate }),
      placeholder,
    }),
    [concurrency, enrichDelay, failureRate, placeholder],
  );

  const style: SpreadsheetStyle = {
    "--generated": settings.accentColor,
    "--selection-tint": settings.selectionColor,
  };

  return (
    <Spreadsheet
      aria-label="People"
      className="h-dvh"
      style={style}
      data={people}
      columns={personColumns}
      getRowId={getRowId}
      createRow={createRow}
      onDataChange={setPeople}
      generation={generation}
      enrichLabel={settings.enrichLabel}
      showRowActions={settings.rowActions}
      showRowNumbers={settings.rowNumbers}
      showStatusBar={settings.statusBar}
    />
  );
};

const Preview = ({
  accentColor = controls.accentColor.default,
  concurrency = controls.concurrency.default,
  enrichDelay = controls.enrichDelay.default,
  enrichLabel = controls.enrichLabel.default,
  failureRate = controls.failureRate.default,
  placeholder = controls.placeholder.default,
  rowActions = controls.rowActions.default,
  rowNumbers = controls.rowNumbers.default,
  rows = controls.rows.default,
  selectionColor = controls.selectionColor.default,
  statusBar = controls.statusBar.default,
}: Partial<PreviewProps>) => (
  <>
    <People
      key={rows}
      rows={rows}
      settings={{
        accentColor,
        concurrency,
        enrichDelay,
        enrichLabel,
        failureRate,
        placeholder,
        rowActions,
        rowNumbers,
        selectionColor,
        statusBar,
      }}
    />
    <Toaster position="bottom-right" theme="system" />
  </>
);

export default Preview;
