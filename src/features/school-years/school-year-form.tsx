import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type SchoolYearFormValues, schoolYearFormSchema } from "./schema";

type SchoolYearFormProps = {
  defaultValues: SchoolYearFormValues;
  submitLabel: string;
  onSubmit: (values: SchoolYearFormValues) => Promise<unknown>;
};

export function SchoolYearForm({ defaultValues, submitLabel, onSubmit }: SchoolYearFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SchoolYearFormValues>({
    resolver: zodResolver(schoolYearFormSchema),
    defaultValues,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField required id="name" label="School year" error={errors.name}>
          <Input placeholder="2026-2027" {...register("name")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="start_date" label="First day (optional)" error={errors.start_date}>
            <Input type="date" {...register("start_date")} />
          </FormField>
          <FormField id="end_date" label="Last day (optional)" error={errors.end_date}>
            <Input type="date" {...register("end_date")} />
          </FormField>
        </div>
        <div>
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
