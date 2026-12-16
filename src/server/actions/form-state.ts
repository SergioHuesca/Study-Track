export type FormState = {
  ok: boolean;
  /** Increments on every response so the form can re-mount with the submitted values. */
  attempt: number;
  fieldErrors?: Record<string, string>;
  formError?: string;
  /** The submitted values, echoed back so a failed submit doesn't wipe what was typed. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false, attempt: 0 };

/** The string fields of a form submission, ignoring files and Next's internal fields. */
export function formValues(
  formData: FormData,
  names: readonly string[],
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const name of names) {
    const v = formData.get(name);
    if (typeof v === "string") values[name] = v.slice(0, 200);
  }
  return values;
}
