import assert from "node:assert/strict";
import { test } from "node:test";

import * as drizzleSchema from "@repo/db/drizzle-schema-auth";
import { getAuthTables } from "better-auth/db";
import { Column, getColumns, is, Table } from "drizzle-orm";

import { parseEnv } from "../env.ts";
import { authOptionsOf } from "./auth.ts";

for (const [model, authTable] of Object.entries(getAuthTables(authOptionsOf(parseEnv({}))))) {
  test(`${model} matches better-auth's fields and nullability`, () => {
    const table = Object.entries(drizzleSchema).find(([key]) => key === authTable.modelName)?.[1];
    assert.ok(is(table, Table), `Missing table export: ${authTable.modelName}`);

    const columns = new Map(Object.entries(getColumns(table)));

    const fields = Object.entries(authTable.fields).map(([key, field]) => ({
      name: field.fieldName ?? key,
      required: field.required === true,
    }));

    assert.deepEqual(
      [...columns.keys()].toSorted(),
      ["id", ...fields.map((field) => field.name)].toSorted(),
    );

    for (const field of fields) {
      const column: unknown = columns.get(field.name);
      assert.ok(is(column, Column), `Missing column: ${field.name}`);
      assert.equal(column.notNull, field.required, `${model}.${field.name} nullability`);
    }
  });
}
