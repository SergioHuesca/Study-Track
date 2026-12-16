import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { curriculum } from "./curriculum";
import { curriculumSchema, planWeekSchema } from "./schema";

const allIds = curriculum.weeks.flatMap((w) => w.items.map((i) => i.id));

describe("curriculum", () => {
  it("matches the schema (25 weeks, 5 domains, weights sum to 100, unique ids)", () => {
    const result = curriculumSchema.safeParse(curriculum);
    expect(result.success, JSON.stringify(result.error?.issues, null, 2)).toBe(
      true,
    );
  });

  it("uses the v2.0 exam weights", () => {
    expect(curriculum.domains.map((d) => d.weight)).toEqual([
      25, 25, 20, 20, 10,
    ]);
  });

  it("gives every study-week item a domain, and setup/integration items none", () => {
    for (const week of curriculum.weeks) {
      for (const item of week.items) {
        if (week.category === "study")
          expect(item.domainId, item.id).toBeDefined();
        else expect(item.domainId, item.id).toBeUndefined();
      }
    }
  });

  it("categorises weeks as in the plan", () => {
    const byCategory = (c: string) =>
      curriculum.weeks.filter((w) => w.category === c).map((w) => w.number);
    expect(byCategory("setup")).toEqual([0]);
    expect(byCategory("integration")).toEqual([21, 22, 23, 24]);
    expect(byCategory("study")).toHaveLength(20);
  });

  it("covers every domain with at least one item", () => {
    for (const d of curriculum.domains) {
      const count = curriculum.weeks
        .flatMap((w) => w.items)
        .filter((i) => i.domainId === d.id).length;
      expect(count, d.name).toBeGreaterThan(0);
    }
  });

  it("includes the recurring subnetting and Anki items in every study week", () => {
    for (const week of curriculum.weeks.filter((w) => w.category === "study")) {
      const kinds = week.items.map((i) => i.kind);
      expect(kinds, `week ${week.number}`).toContain("subnetting");
      expect(kinds, `week ${week.number}`).toContain("anki");
    }
  });

  it("lowers the goal only for exam week", () => {
    const overrides = curriculum.weeks.filter(
      (w) => w.goalMinutes !== undefined,
    );
    expect(overrides.map((w) => [w.number, w.goalMinutes])).toEqual([
      [24, 120],
    ]);
  });

  it("never removes or renames an item id without a note in docs/content-changes.md", () => {
    const snapshotPath = join(__dirname, "item-ids.snapshot.json");
    if (process.env.UPDATE_ITEM_IDS === "1") {
      // Append-only: removed ids stay in the snapshot, so they still need a note.
      const previous = JSON.parse(
        readFileSync(snapshotPath, "utf8"),
      ) as string[];
      const union = [
        ...previous,
        ...allIds.filter((id) => !previous.includes(id)),
      ];
      writeFileSync(snapshotPath, JSON.stringify(union, null, 2) + "\n");
    }
    const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8")) as string[];
    const changes = readFileSync(
      join(__dirname, "../../docs/content-changes.md"),
      "utf8",
    );
    const missing = snapshot.filter(
      (id) => !allIds.includes(id) && !changes.includes("`" + id + "`"),
    );
    expect(
      missing,
      "ids removed without a note in docs/content-changes.md",
    ).toEqual([]);
    const added = allIds.filter((id) => !snapshot.includes(id));
    expect(added, "new ids: run `pnpm content:update-ids`").toEqual([]);
  });
});

describe("planWeekSchema", () => {
  const base = { number: 5, title: "x", category: "study" as const };

  it("rejects an item id that does not belong to its week", () => {
    const r = planWeekSchema.safeParse({
      ...base,
      items: [
        {
          id: "w06-practice-trunks",
          kind: "practice",
          title: "t",
          domainId: 2,
        },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("rejects a study item without a domain and an integration item with one", () => {
    expect(
      planWeekSchema.safeParse({
        ...base,
        items: [{ id: "w05-practice-a", kind: "practice", title: "t" }],
      }).success,
    ).toBe(false);
    expect(
      planWeekSchema.safeParse({
        number: 21,
        title: "x",
        category: "integration",
        items: [
          { id: "w21-activity-a", kind: "activity", title: "t", domainId: 1 },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects malformed ids", () => {
    expect(
      planWeekSchema.safeParse({
        ...base,
        items: [
          { id: "W05 Trunks", kind: "practice", title: "t", domainId: 2 },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("item kinds", () => {
  it("rejects an id whose segment does not match its kind", () => {
    const r = planWeekSchema.safeParse({
      number: 5,
      title: "x",
      category: "study",
      items: [
        { id: "w05-video-trunks", kind: "practice", title: "t", domainId: 2 },
      ],
    });
    expect(r.success).toBe(false);
  });
});

describe("curriculumSchema", () => {
  it("rejects weights that do not sum to 100, wrong week order and duplicate ids", () => {
    const domains = curriculum.domains.map((d) =>
      d.id === 5 ? { ...d, weight: 11 } : d,
    );
    const weeks = [...curriculum.weeks];
    [weeks[1], weeks[2]] = [weeks[2], weeks[1]];
    weeks[3] = { ...weeks[3], items: [...weeks[3].items, weeks[3].items[0]] };
    const r = curriculumSchema.safeParse({ domains, weeks });
    expect(r.success).toBe(false);
    const messages = r.error!.issues.map((i) => i.message).join("\n");
    expect(messages).toMatch(/sum to 101/);
    expect(messages).toMatch(/expected week 1/);
    expect(messages).toMatch(/duplicate id/);
  });
});
