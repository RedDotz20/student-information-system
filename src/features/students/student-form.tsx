import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type StudentFormValues, studentFormSchema } from "./schema";

const emptyValues: StudentFormValues = {
  student_number: "",
  first_name: "",
  last_name: "",
  email: "",
  date_of_birth: "",
  program: "",
  year_level: 1,
};

type StudentFormProps = {
  defaultValues?: Partial<StudentFormValues>;
  submitLabel: string;
  onSubmit: (values: StudentFormValues) => Promise<unknown>;
};

export function StudentForm({ defaultValues, submitLabel, onSubmit }: StudentFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: { ...emptyValues, ...defaultValues },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="student_number" label="Student number" error={errors.student_number}>
            <Input placeholder="2025-0001" {...register("student_number")} />
          </FormField>
          <FormField id="email" label="Email" error={errors.email}>
            <Input type="email" {...register("email")} />
          </FormField>
          <FormField id="first_name" label="First name" error={errors.first_name}>
            <Input {...register("first_name")} />
          </FormField>
          <FormField id="last_name" label="Last name" error={errors.last_name}>
            <Input {...register("last_name")} />
          </FormField>
          <FormField id="program" label="Program" error={errors.program}>
            <Input placeholder="BS Computer Science" {...register("program")} />
          </FormField>
          <FormField id="year_level" label="Year level" error={errors.year_level}>
            <Input
              type="number"
              min={1}
              max={6}
              {...register("year_level", { valueAsNumber: true })}
            />
          </FormField>
          <FormField
            id="date_of_birth"
            label="Date of birth (optional)"
            error={errors.date_of_birth}
          >
            <Input type="date" {...register("date_of_birth")} />
          </FormField>
        </div>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
