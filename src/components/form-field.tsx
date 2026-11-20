import { cloneElement, type ReactElement } from "react";
import type { FieldError as RHFFieldError } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

type FormFieldProps = {
  id: string;
  label: string;
  description?: string;
  error?: RHFFieldError;
  /** A single form control (Input, Textarea, SelectTrigger wrapper…). */
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean }>;
};

/** Label + control + Zod error message, wired for accessibility. */
export function FormField({ id, label, description, error, children }: FormFieldProps) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {cloneElement(children, { id, "aria-invalid": error ? true : undefined })}
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  );
}
