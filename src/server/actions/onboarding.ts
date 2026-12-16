"use server";

import { redirect } from "next/navigation";
import { settingsInputSchema } from "@/domain/settings";
import { createInitialSettings } from "@/server/repositories/settings";
import { requireUserForAction, UnauthorizedError } from "@/server/require-user";
import { formValues, type FormState } from "./form-state";

const FIELDS = [
  "timeZone",
  "planStart",
  "examDate",
  "weeklyGoalMinutes",
] as const;

export async function completeOnboarding(
  prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const attempt = (Number(prev?.attempt) || 0) + 1;
  const values = formValues(formData, FIELDS);
  let userId: string;
  try {
    userId = (await requireUserForAction()).id;
  } catch (error) {
    if (error instanceof UnauthorizedError)
      return {
        ok: false,
        attempt,
        values,
        formError: "Your session ended. Please sign in again.",
      };
    throw error;
  }

  const parsed = settingsInputSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, attempt, values, fieldErrors };
  }

  await createInitialSettings(userId, parsed.data);
  redirect("/");
}
