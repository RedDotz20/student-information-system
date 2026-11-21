import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, type DefaultValues, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ageFrom,
  documentsToSubmit,
  type StudentFormValues,
  sexes,
  studentDocuments,
  studentFormSchema,
} from "./schema";

const emptyValues: DefaultValues<StudentFormValues> = {
  lrn: "",
  last_name: "",
  first_name: "",
  middle_name: "",
  date_of_birth: "",
  contact_number: "",
  address: "",
  father_name: "",
  father_occupation: "",
  mother_name: "",
  mother_occupation: "",
  previous_school: "",
  submitted_documents: [],
  remarks: "",
};

type StudentFormProps = {
  defaultValues?: DefaultValues<StudentFormValues>;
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

  const dateOfBirth = watch("date_of_birth");
  const missingDocuments = documentsToSubmit(watch("submitted_documents") ?? []);
  const age = /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth ?? "")
    ? ageFrom(dateOfBirth, new Date())
    : undefined;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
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
            <FormField id="sex" label="Sex" error={errors.sex}>
              <Controller
                control={control}
                name="sex"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger id="sex" aria-invalid={!!errors.sex} className="w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(sexes).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField id="lrn" label="LRN (optional)" error={errors.lrn}>
              <Input inputMode="numeric" placeholder="12 digits" {...register("lrn")} />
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
          <FormField
            id="previous_school"
            label="Previous school (optional)"
            error={errors.previous_school}
          >
            <Input {...register("previous_school")} />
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
