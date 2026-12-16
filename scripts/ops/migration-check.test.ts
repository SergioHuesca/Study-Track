import { describe, expect, it } from "vitest";
import { findDestructive } from "./migration-check";

describe("findDestructive (S-02 AC3)", () => {
  it("allows additive migrations", () => {
    const sql = `CREATE TABLE "x" ("id" text);
--> statement-breakpoint
ALTER TABLE "x" ADD COLUMN "y" integer;
CREATE INDEX "x_y" ON "x" ("y");`;
    expect(findDestructive("0002.sql", sql)).toEqual([]);
  });

  it.each([
    `DROP TABLE "x";`,
    `ALTER TABLE "x" DROP COLUMN "y";`,
    `ALTER TABLE "x" RENAME COLUMN "a" TO "b";`,
    `ALTER TABLE "x" ALTER COLUMN "a" SET DATA TYPE bigint;`,
    `ALTER TABLE "x" ALTER COLUMN "a" TYPE bigint;`,
    `ALTER TABLE "x" ALTER COLUMN "a" SET NOT NULL;`,
    `TRUNCATE "x";`,
    `DELETE FROM "x";`,
    `ALTER TABLE "x" DROP CONSTRAINT "c";`,
  ])("flags %s", (sql) => {
    expect(findDestructive("m.sql", sql)).toHaveLength(1);
  });

  it("reports the line of the offending statement and ignores comments", () => {
    const sql = `-- DROP TABLE in a comment is fine
CREATE TABLE "a" ("id" text);
--> statement-breakpoint

DROP TABLE "b";`;
    expect(findDestructive("m.sql", sql)).toEqual([
      { file: "m.sql", line: 5, statement: `DROP TABLE "b"` },
    ]);
  });
});
