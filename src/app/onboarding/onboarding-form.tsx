"use client";

import { useActionState, useEffect, useState } from "react";
import { DEFAULT_SETTINGS } from "@/domain/settings";
import { completeOnboarding } from "@/server/actions/onboarding";
import { initialFormState } from "@/server/actions/form-state";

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
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {hint && (
        <p
          id={`${id}-hint`}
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

export function OnboardingForm({ timeZones }: { timeZones: string[] }) {
  const [state, action, pending] = useActionState(
    completeOnboarding,
    initialFormState,
  );
  const [timeZone, setTimeZone] = useState<string>(DEFAULT_SETTINGS.timeZone);
  const e = state.fieldErrors ?? {};

  // Pre-fill the browser's time zone after hydration (S-20 AC1).
  useEffect(() => {
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only value
    if (timeZones.includes(browserZone)) setTimeZone(browserZone);
  }, [timeZones]);

  const describedBy = (id: string, hint = false) =>
    [hint ? `${id}-hint` : null, e[id] ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Field
        id="timeZone"
        label="Time zone"
        hint="Weeks run Monday to Sunday in this time zone."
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
          {timeZones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </Field>
      <Field id="planStart" label="Plan start (a Monday)" error={e.planStart}>
        <input
          id="planStart"
          name="planStart"
          type="date"
          defaultValue={DEFAULT_SETTINGS.planStart}
          required
          aria-invalid={Boolean(e.planStart)}
          aria-describedby={describedBy("planStart")}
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
          defaultValue={DEFAULT_SETTINGS.examDate}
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
          defaultValue={DEFAULT_SETTINGS.weeklyGoalMinutes}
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
