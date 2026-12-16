"use server";

import { redirect } from "next/navigation";
import { settingsInputSchema } from "@/domain/settings";
import { createInitialSettings } from "@/server/repositories/settings";
import { requireUserForAction, UnauthorizedError } from "@/server/require-user";
import type { FormState } from "./form-state";

export async function completeOnboarding(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  let userId: string;
  try {
    userId = (await requireUserForAction()).id;
  } catch (error) {
    if (error instanceof UnauthorizedError)
      return {
        ok: false,
        formError: "Your session ended. Please sign in again.",
      };
    throw error;
  }

  const parsed = settingsInputSchema.safeParse({
    timeZone: formData.get("timeZone"),
    planStart: formData.get("planStart"),
    examDate: formData.get("examDate"),
    weeklyGoalMinutes: formData.get("weeklyGoalMinutes"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, fieldErrors };
  }

  await createInitialSettings(userId, parsed.data);
  redirect("/");
}
