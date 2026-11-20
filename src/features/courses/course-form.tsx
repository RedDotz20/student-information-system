import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type CourseFormValues, courseFormSchema } from "./schema";

const emptyValues: CourseFormValues = { code: "", title: "", description: "", units: 3 };

type CourseFormProps = {
  defaultValues?: Partial<CourseFormValues>;
  submitLabel: string;
  onSubmit: (values: CourseFormValues) => Promise<unknown>;
};

export function CourseForm({ defaultValues, submitLabel, onSubmit }: CourseFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: { ...emptyValues, ...defaultValues },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr_auto]">
          <FormField id="code" label="Code" error={errors.code}>
            <Input placeholder="CS101" {...register("code")} />
          </FormField>
          <FormField id="title" label="Title" error={errors.title}>
            <Input {...register("title")} />
          </FormField>
          <FormField id="units" label="Units" error={errors.units}>
            <Input
              type="number"
              min={1}
              max={10}
              className="sm:w-24"
              {...register("units", { valueAsNumber: true })}
            />
          </FormField>
        </div>
        <FormField id="description" label="Description (optional)" error={errors.description}>
          <Textarea rows={3} {...register("description")} />
        </FormField>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
