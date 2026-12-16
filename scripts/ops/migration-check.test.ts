import { describe, expect, it } from "vitest";
import {
  changedExisting,
  findDestructive,
  journalProblems,
  sanitize,
} from "./migration-check";

describe("findDestructive (S-02 AC3)", () => {
  it("allows additive migrations", () => {
    const sql = `CREATE TABLE "x" ("id" text, "p" text REFERENCES "y"("id") ON DELETE cascade ON UPDATE no action);
--> statement-breakpoint
ALTER TABLE "x" ADD COLUMN "y" integer;
ALTER TABLE "x" ADD COLUMN "z" text DEFAULT 'a' NOT NULL;
ALTER TABLE "x" ALTER COLUMN "y" DROP NOT NULL;
ALTER TABLE "x" ALTER COLUMN "y" DROP DEFAULT;
ALTER TABLE "x" ADD CONSTRAINT "fk" FOREIGN KEY ("p") REFERENCES "y"("id") ON DELETE set null ON UPDATE set null;
CREATE INDEX "x_y" ON "x" ("y");`;
    expect(findDestructive("0002.sql", sql)).toEqual([]);
  });

  it.each([
    `DROP TABLE "x";`,
    `DROP INDEX "x_y";`,
    `ALTER TABLE "x" DROP COLUMN "y";`,
    `ALTER TABLE "x" DROP CONSTRAINT "c";`,
    `ALTER TABLE "x" RENAME COLUMN "a" TO "b";`,
    `ALTER TABLE "x" RENAME TO "z";`,
    `ALTER TABLE "x" ALTER COLUMN "a" SET DATA TYPE bigint;`,
    `ALTER TABLE "x" ALTER COLUMN "a" TYPE bigint;`,
    `ALTER TABLE "x" ALTER COLUMN "a" SET NOT NULL;`,
    `ALTER TABLE "x" ADD COLUMN "b" text NOT NULL;`,
    `TRUNCATE "x";`,
    `DELETE FROM "x";`,
    `UPDATE "x" SET "a" = 1;`,
  ])("flags %s", (sql) => {
    expect(findDestructive("m.sql", sql)).toHaveLength(1);
  });

  it("ignores keywords inside comments, strings, identifiers and $$ bodies", () => {
    const sql = `-- DROP TABLE in a comment is fine
/* DELETE FROM "x"; */
CREATE TABLE "drop table" ("id" text DEFAULT 'DROP TABLE x; UPDATE y');
CREATE FUNCTION f() RETURNS void AS $$ BEGIN DELETE FROM t; END $$ LANGUAGE plpgsql;
CREATE FUNCTION g() RETURNS void AS $body$ UPDATE t SET a = 1; $body$ LANGUAGE sql;`;
    expect(findDestructive("m.sql", sql)).toEqual([]);
  });

  it("reports the line of the offending statement", () => {
    const sql = `-- header
CREATE TABLE "a" ("id" text);
--> statement-breakpoint

DROP TABLE "b";`;
    expect(findDestructive("m.sql", sql)).toEqual([
      { file: "m.sql", line: 5, statement: `DROP TABLE "b"` },
    ]);
  });

  it("keeps the length and newlines when sanitizing", () => {
    const sql = `SELECT 'a;\nb' -- c\n;`;
    const clean = sanitize(sql);
    expect(clean).toHaveLength(sql.length);
    expect(clean.split("\n")).toHaveLength(sql.split("\n").length);
    expect(clean.indexOf(";")).toBe(sql.lastIndexOf(";"));
  });
});

describe("changedExisting", () => {
  it("allows new files only", () => {
    expect(
      changedExisting([
        { status: "A", file: "0002_new.sql" },
        { status: "M", file: "0001_settings.sql" },
        { status: "D", file: "0000_init.sql" },
        { status: "R100", file: "0003_x.sql" },
      ]).map((c) => c.status),
    ).toEqual(["M", "D", "R100"]);
  });
});

describe("journalProblems", () => {
  const base = {
    entries: [
      { tag: "0000_init", when: 100 },
      { tag: "0001_settings", when: 200 },
    ],
  };

  it("accepts entries newer than main's newest", () => {
    expect(
      journalProblems(base, {
        entries: [...base.entries, { tag: "0002_x", when: 300 }],
      }),
    ).toEqual([]);
  });

  it("flags an entry dated before main's newest (drizzle would skip it)", () => {
    expect(
      journalProblems(base, {
        entries: [...base.entries, { tag: "0002_x", when: 150 }],
      }),
    ).toEqual([expect.stringContaining("0002_x")]);
  });

  it("flags a removed entry", () => {
    expect(journalProblems(base, { entries: [base.entries[0]] })).toEqual([
      "0001_settings: removed from the journal.",
    ]);
  });
});
