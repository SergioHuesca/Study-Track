"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isoWeekday, isValidLocalDate } from "@/domain/plan-calendar";
import { canonicalTimeZone, DEFAULT_SETTINGS } from "@/domain/settings";
import { groupTimeZones, timeZoneLabel } from "@/domain/time-zones";
import { completeOnboarding } from "@/server/actions/onboarding";
import { initialFormState, type FormState } from "@/server/actions/form-state";
import { formatLocalDate } from "@/ui/format";

const FIELD_ORDER = [
  "timeZone",
  "planStart",
  "examDate",
  "weeklyGoalMinutes",
] as const;

const inputClass =
  "min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-base dark:border-zinc-700 dark:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 aria-[invalid=true]:border-red-600";

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {hint && (
        <p
          id={`${id}-hint`}
          aria-live={id === "planStart" ? "polite" : undefined}
          className="text-sm text-zinc-600 dark:text-zinc-400"
        >
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p
          id={`${id}-error`}
          className="text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function weekdayHint(date: string): string {
  if (!isValidLocalDate(date)) return "Weeks run Monday to Sunday.";
  const label = formatLocalDate(date, { year: true });
  return isoWeekday(date) === 1
    ? `${label}. Week 1 starts that day.`
    : `${label} is not a Monday. Pick a Monday.`;
}

export function OnboardingForm({ timeZones }: { timeZones: string[] }) {
  const [state, action, pending] = useActionState(
    completeOnboarding,
    initialFormState,
  );
  // Re-mount the fields on every response so they show the submitted values
  // (React 19 resets uncontrolled inputs after a form action).
  return (
    <OnboardingFields
      key={state.attempt}
      state={state}
      action={action}
      pending={pending}
      timeZones={timeZones}
    />
  );
}

function OnboardingFields({
  state,
  action,
  pending,
  timeZones,
}: {
  state: FormState;
  action: (formData: FormData) => void;
  pending: boolean;
  timeZones: string[];
}) {
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const zoneSet = useMemo(() => new Set(timeZones), [timeZones]);
  const groups = useMemo(() => groupTimeZones(timeZones), [timeZones]);
  const [timeZone, setTimeZone] = useState<string>(
    v.timeZone && zoneSet.has(v.timeZone)
      ? v.timeZone
      : DEFAULT_SETTINGS.timeZone,
  );
  const [detected, setDetected] = useState<string | null>(null);
  const [planStart, setPlanStart] = useState<string>(
    v.planStart ?? DEFAULT_SETTINGS.planStart,
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Read the browser's zone after hydration (S-20 AC1); pre-select it on first load only.
  useEffect(() => {
    const zone = canonicalTimeZone(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    if (!zone || !zoneSet.has(zone)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only value
    setDetected(zone);
    if (state.attempt === 0) setTimeZone(zone);
  }, [zoneSet, state.attempt]);

  // After a failed submit, move focus to the first invalid field.
  useEffect(() => {
    const first = FIELD_ORDER.find((name) => state.fieldErrors?.[name]);
    if (first)
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state.fieldErrors]);

  const describedBy = (id: string, hint = false) =>
    [hint ? `${id}-hint` : null, e[id] ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <form
      ref={formRef}
      action={action}
      className="flex flex-col gap-5"
      noValidate
    >
      <Field
        id="timeZone"
        label="Time zone"
        hint={
          detected && detected !== timeZone
            ? `Detected: ${detected.replaceAll("_", " ")}. Weeks run Monday to Sunday in this time zone.`
            : "Weeks run Monday to Sunday in this time zone."
        }
        error={e.timeZone}
      >
        <select
          id="timeZone"
          name="timeZone"
          value={timeZone}
          onChange={(ev) => setTimeZone(ev.target.value)}
          aria-invalid={Boolean(e.timeZone)}
          aria-describedby={describedBy("timeZone", true)}
          className={inputClass}
        >
          {groups.map((g) => (
            <optgroup key={g.region} label={g.region}>
              {g.zones.map((z) => (
                <option key={z} value={z}>
                  {timeZoneLabel(z)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field
        id="planStart"
        label="Plan start (a Monday)"
        hint={weekdayHint(planStart)}
        error={e.planStart}
      >
        <input
          id="planStart"
          name="planStart"
          type="date"
          defaultValue={v.planStart ?? DEFAULT_SETTINGS.planStart}
          onChange={(ev) => setPlanStart(ev.target.value)}
          required
          aria-invalid={Boolean(e.planStart)}
          aria-describedby={describedBy("planStart", true)}
          className={inputClass}
        />
      </Field>
      <Field
        id="examDate"
        label="Exam date"
        hint="You can change it once you book the exam."
        error={e.examDate}
      >
        <input
          id="examDate"
          name="examDate"
          type="date"
          defaultValue={v.examDate ?? DEFAULT_SETTINGS.examDate}
          required
          aria-invalid={Boolean(e.examDate)}
          aria-describedby={describedBy("examDate", true)}
          className={inputClass}
        />
      </Field>
      <Field
        id="weeklyGoalMinutes"
        label="Weekly goal (minutes)"
        hint="Your plan: 3 blocks of 2 hours = 360 minutes."
        error={e.weeklyGoalMinutes}
      >
        <input
          id="weeklyGoalMinutes"
          name="weeklyGoalMinutes"
          type="number"
          inputMode="numeric"
          min={30}
          max={3000}
          step={30}
          defaultValue={
            v.weeklyGoalMinutes ?? String(DEFAULT_SETTINGS.weeklyGoalMinutes)
          }
          required
          aria-invalid={Boolean(e.weeklyGoalMinutes)}
          aria-describedby={describedBy("weeklyGoalMinutes", true)}
          className={inputClass}
        />
      </Field>
      <p
        role="alert"
        className="text-sm text-red-700 empty:hidden dark:text-red-400"
      >
        {state.formError ??
          (Object.keys(e).length > 0
            ? "Please fix the highlighted fields."
            : "")}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-lg bg-zinc-900 px-5 font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? "Saving…" : "Start tracking"}
      </button>
    </form>
  );
}
