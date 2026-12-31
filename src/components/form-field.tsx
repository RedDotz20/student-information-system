import type { ReactNode } from "react";
import type { FieldError as RHFFieldError } from "react-hook-form";
import { FieldControlContext } from "@/components/field-context";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

type FormFieldProps = {
  id: string;
  /** Ends in "(optional)" when a text field can stay empty. */
  label: string;
  description?: string;
  error?: Pick<RHFFieldError, "message">;
  /** Announced to screen readers; the Zod schema enforces it. */
  required?: boolean;
  /** Contains one Input, Textarea or SelectTrigger, at any depth. */
  children: ReactNode;
};

/** Label + control + Zod error message. The control reads its ARIA attributes from context. */
export function FormField({ id, label, description, error, required, children }: FormFieldProps) {
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy = [description && descriptionId, error && errorId].filter(Boolean).join(" ");
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FieldControlContext
        value={{
          id,
          "aria-describedby": describedBy || undefined,
          "aria-invalid": error ? true : undefined,
          "aria-required": required || undefined,
        }}
      >
        {children}
      </FieldControlContext>
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      <FieldError id={errorId} errors={[error]} />
    </Field>
  );
}
