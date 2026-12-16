import type { ChecklistItem, ItemKind, PlanWeek } from "@/content/schema";
import { domains } from "@/content/curriculum";

const KIND_LABEL: Record<ItemKind, string> = {
  setup: "Setup",
  video: "Video",
  reading: "Reading",
  practice: "Lab",
  subnetting: "Subnetting",
  anki: "Anki",
  activity: "Activity",
};

const DOMAIN_BY_ID = new Map(domains.map((d) => [d.id, d]));

function DomainTag({ item }: { item: ChecklistItem }) {
  const domain = item.domainId ? DOMAIN_BY_ID.get(item.domainId) : undefined;
  if (!domain) return null;
  return (
    <span
      lang="es"
      className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      title={domain.name}
    >
      <span className="sr-only" lang="en">
        Exam domain:{" "}
      </span>
      {domain.shortName}
    </span>
  );
}

/** Read-only checklist of a plan week. Ticking items arrives with S-08. */
export function WeekChecklist({ week }: { week: PlanWeek }) {
  if (week.items.length === 0)
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
        Nothing is planned for this week.
      </p>
    );
  const showKind = new Set(week.items.map((i) => i.kind)).size > 1;
  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {week.items.map((item) => (
        <li
          key={item.id}
          className="flex min-h-11 flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-3"
        >
          {showKind && (
            <span className="text-xs font-medium tracking-wide text-zinc-600 uppercase sm:mt-0.5 sm:w-24 sm:shrink-0 dark:text-zinc-400">
              {KIND_LABEL[item.kind]}
            </span>
          )}
          <span className="flex flex-1 items-start justify-between gap-3">
            <span lang={item.lang ?? "es"}>{item.title}</span>
            <DomainTag item={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}
