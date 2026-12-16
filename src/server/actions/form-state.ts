export type FormState = {
  ok: boolean;
  fieldErrors?: Record<string, string>;
  formError?: string;
};

export const initialFormState: FormState = { ok: false };
