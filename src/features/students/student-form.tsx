import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, type DefaultValues, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ageFrom,
  documentsToSubmit,
  gradeLabel,
  gradesByLevel,
  levelOf,
  type StudentFormValues,
  studentDocuments,
  studentFormSchema,
} from "./schema";

const emptyValues: DefaultValues<StudentFormValues> = {
  registration_number: "",
  lrn: "",
  last_name: "",
  first_name: "",
  middle_name: "",
  section: "",
  date_of_birth: "",
  contact_number: "",
  address: "",
  father_name: "",
  father_occupation: "",
  mother_name: "",
  mother_occupation: "",
  is_new: true,
  previous_school: "",
  submitted_documents: [],
  remarks: "",
};

type StudentFormProps = {
  defaultValues?: StudentFormValues;
  submitLabel: string;
  onSubmit: (values: StudentFormValues) => Promise<unknown>;
};

export function StudentForm({ defaultValues, submitLabel, onSubmit }: StudentFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: defaultValues ?? emptyValues,
  });

  const grade = watch("grade");
  const dateOfBirth = watch("date_of_birth");
  const missingDocuments = documentsToSubmit(watch("submitted_documents") ?? []);
  const age = /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth ?? "")
    ? ageFrom(dateOfBirth, new Date())
    : undefined;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FieldSet>
          <FieldLegend>Enrollment</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="registration_number"
              label="Registration number"
              error={errors.registration_number}
            >
              <Input placeholder="2025-0001" {...register("registration_number")} />
            </FormField>
            <FormField id="lrn" label="LRN (optional)" error={errors.lrn}>
              <Input inputMode="numeric" placeholder="12 digits" {...register("lrn")} />
            </FormField>
            <FormField
              id="grade"
              label="Grade"
              description={grade === undefined ? undefined : `Level: ${levelOf(grade)}`}
              error={errors.grade}
            >
              <Controller
                control={control}
                name="grade"
                render={({ field }) => (
                  <Select
                    value={field.value === undefined ? "" : String(field.value)}
                    onValueChange={(value) => field.onChange(Number(value))}
                  >
                    <SelectTrigger id="grade" aria-invalid={!!errors.grade} className="w-full">
                      <SelectValue placeholder="Select a grade" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(gradesByLevel).map(([level, grades]) => (
                        <SelectGroup key={level}>
                          <SelectLabel>{level}</SelectLabel>
                          {grades.map((g) => (
                            <SelectItem key={g} value={String(g)}>
                              {gradeLabel(g)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField id="section" label="Section (optional)" error={errors.section}>
              <Input {...register("section")} />
            </FormField>
            <FormField
              id="previous_school"
              label="Previous school (optional)"
              error={errors.previous_school}
            >
              <Input {...register("previous_school")} />
            </FormField>
            <Field orientation="horizontal">
              <input
                id="is_new"
                type="checkbox"
                className="size-4 accent-primary"
                {...register("is_new")}
              />
              <FieldLabel htmlFor="is_new">New student</FieldLabel>
            </Field>
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Personal information</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="last_name" label="Surname" error={errors.last_name}>
              <Input autoComplete="family-name" {...register("last_name")} />
            </FormField>
            <FormField id="first_name" label="First name" error={errors.first_name}>
              <Input autoComplete="given-name" {...register("first_name")} />
            </FormField>
            <FormField id="middle_name" label="Middle name (optional)" error={errors.middle_name}>
              <Input autoComplete="additional-name" {...register("middle_name")} />
            </FormField>
            <FormField
              id="date_of_birth"
              label="Date of birth"
              description={age === undefined ? undefined : `Age: ${age}`}
              error={errors.date_of_birth}
            >
              <Input type="date" {...register("date_of_birth")} />
            </FormField>
            <FormField
              id="contact_number"
              label="Contact number (optional)"
              error={errors.contact_number}
            >
              <Input type="tel" autoComplete="tel" {...register("contact_number")} />
            </FormField>
          </div>
          <FormField id="address" label="Address (optional)" error={errors.address}>
            <Input autoComplete="street-address" {...register("address")} />
          </FormField>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Parents (optional)</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="father_name" label="Father's name" error={errors.father_name}>
              <Input {...register("father_name")} />
            </FormField>
            <FormField
              id="father_occupation"
              label="Father's occupation"
              error={errors.father_occupation}
            >
              <Input {...register("father_occupation")} />
            </FormField>
            <FormField id="mother_name" label="Mother's name" error={errors.mother_name}>
              <Input {...register("mother_name")} />
            </FormField>
            <FormField
              id="mother_occupation"
              label="Mother's occupation"
              error={errors.mother_occupation}
            >
              <Input {...register("mother_occupation")} />
            </FormField>
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Submitted documents upon enrollment</FieldLegend>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(studentDocuments).map(([key, label]) => (
              <Field key={key} orientation="horizontal">
                <input
                  id={`doc-${key}`}
                  type="checkbox"
                  value={key}
                  className="size-4 accent-primary"
                  {...register("submitted_documents")}
                />
                <FieldLabel htmlFor={`doc-${key}`}>{label}</FieldLabel>
              </Field>
            ))}
          </div>
          <p className="text-muted-foreground text-sm">
            Need to submit:{" "}
            {missingDocuments.length === 0
              ? "none"
              : missingDocuments.map((doc) => studentDocuments[doc]).join(", ")}
          </p>
        </FieldSet>

        <FormField id="remarks" label="Remarks (optional)" error={errors.remarks}>
          <Textarea rows={3} {...register("remarks")} />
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
