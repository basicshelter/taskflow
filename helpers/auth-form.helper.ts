import type { AuthField } from "@/lib/auth-validation";

export const getFieldErrors = (
  issues: { path: PropertyKey[]; message: string }[],
): Partial<Record<AuthField, string>> => {
  const errors: Partial<Record<AuthField, string>> = {};

  for (const issue of issues) {
    const field = issue.path[0];
    if (
      (field === "name" || field === "email" || field === "password") &&
      !errors[field]
    ) {
      errors[field] = issue.message;
    }
  }

  return errors;
};
