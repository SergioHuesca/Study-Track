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

function DomainTag({ item }: { item: ChecklistItem }) {
  if (!item.domainId) return null;
  const domain = domains.find((d) => d.id === item.domainId);
  return (
    <span
      className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      title={domain?.name}
    >
      <span className="sr-only">Exam domain </span>D{item.domainId}
    </span>
  );
}

/** Read-only checklist of a plan week. Ticking items arrives with S-08. */
export function WeekChecklist({ week }: { week: PlanWeek }) {
  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {week.items.map((item) => (
        <li key={item.id} className="flex min-h-11 items-start gap-3 px-4 py-3">
          <span className="mt-0.5 w-20 shrink-0 text-xs font-medium tracking-wide text-zinc-600 uppercase dark:text-zinc-400">
            {KIND_LABEL[item.kind]}
          </span>
          <span lang="es" className="flex-1">
            {item.title}
          </span>
          <DomainTag item={item} />
        </li>
      ))}
    </ul>
  );
}
