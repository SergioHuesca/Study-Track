import { z } from "zod";

export const domainIdSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type DomainId = z.infer<typeof domainIdSchema>;

export const domainSchema = z.object({
  id: domainIdSchema,
  name: z.string().min(1),
  /** Short label for tags (Spanish). */
  shortName: z.string().min(1).max(24),
  /** Exam weight in percent (CCNA 200-301 v2.0). */
  weight: z.number().int().positive(),
});
export type Domain = z.infer<typeof domainSchema>;

export const itemKindSchema = z.enum([
  "setup",
  "video",
  "reading",
  "practice",
  "subnetting",
  "anki",
  "activity",
]);
export type ItemKind = z.infer<typeof itemKindSchema>;

/** Stable ids: progress rows reference them, so never rename or remove one silently. */
export const itemIdSchema = z
  .string()
  .regex(
    /^w\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/,
    "item id must look like w05-practice-trunks",
  );

export const checklistItemSchema = z.object({
  id: itemIdSchema,
  kind: itemKindSchema,
  /** Spanish, as written in the study plan. */
  title: z.string().min(1),
  /** Titles are Spanish (as in the plan) unless marked English. */
  lang: z.literal("en").optional(),
  domainId: domainIdSchema.optional(),
});
export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const weekCategorySchema = z.enum(["setup", "study", "integration"]);
export type WeekCategory = z.infer<typeof weekCategorySchema>;

export const planWeekSchema = z
  .object({
    number: z.number().int().min(0).max(24),
    title: z.string().min(1),
    category: weekCategorySchema,
    /** Overrides the weekly goal for this week (e.g. exam week). */
    goalMinutes: z.number().int().positive().optional(),
    items: z.array(checklistItemSchema).min(1),
  })
  .superRefine((week, ctx) => {
    const prefix = `w${String(week.number).padStart(2, "0")}-`;
    week.items.forEach((item, index) => {
      const segment = item.id.slice(prefix.length).split("-")[0];
      if (segment !== item.kind) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "id"],
          message: `item id segment "${segment}" must match kind "${item.kind}"`,
        });
      }
      if (!item.id.startsWith(prefix)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "id"],
          message: `item id must start with ${prefix}`,
        });
      }
      const needsDomain = week.category === "study";
      if (needsDomain && item.domainId === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "domainId"],
          message: "study-week items need a domainId",
        });
      }
      if (!needsDomain && item.domainId !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "domainId"],
          message: "setup and integration items count toward no domain",
        });
      }
    });
  });
export type PlanWeek = z.infer<typeof planWeekSchema>;

export const curriculumSchema = z
  .object({
    domains: z.array(domainSchema).length(5),
    weeks: z.array(planWeekSchema).length(25),
  })
  .superRefine((c, ctx) => {
    const total = c.domains.reduce((sum, d) => sum + d.weight, 0);
    if (total !== 100) {
      ctx.addIssue({
        code: "custom",
        path: ["domains"],
        message: `weights sum to ${total}, not 100`,
      });
    }
    if (new Set(c.domains.map((d) => d.id)).size !== c.domains.length) {
      ctx.addIssue({
        code: "custom",
        path: ["domains"],
        message: "duplicate domain id",
      });
    }
    c.weeks.forEach((w, i) => {
      const expected = i === 0 ? "setup" : i <= 20 ? "study" : "integration";
      if (w.category !== expected) {
        ctx.addIssue({
          code: "custom",
          path: ["weeks", i, "category"],
          message: `week ${i} must be ${expected}`,
        });
      }
      if (w.number !== i) {
        ctx.addIssue({
          code: "custom",
          path: ["weeks", i, "number"],
          message: `expected week ${i}`,
        });
      }
    });
    const seen = new Set<string>();
    c.weeks.forEach((w, wi) =>
      w.items.forEach((item, ii) => {
        if (seen.has(item.id)) {
          ctx.addIssue({
            code: "custom",
            path: ["weeks", wi, "items", ii, "id"],
            message: `duplicate id ${item.id}`,
          });
        }
        seen.add(item.id);
      }),
    );
  });
export type Curriculum = z.infer<typeof curriculumSchema>;
