import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, type DefaultValues, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { ageFrom, type StudentFormValues, sexes, studentFormSchema } from "./schema";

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
    formState: { errors, isDirty, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: defaultValues ?? emptyValues,
  });

  const dateOfBirth = watch("date_of_birth");
  const age = /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth ?? "")
    ? ageFrom(dateOfBirth, new Date())
    : undefined;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <UnsavedChanges dirty={isDirty && !isSubmitting} />
      <FieldGroup>
        <FieldSet>
          <FieldLegend>Personal information</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField required id="last_name" label="Surname" error={errors.last_name}>
              <Input autoComplete="off" {...register("last_name")} />
            </FormField>
            <FormField required id="first_name" label="First name" error={errors.first_name}>
              <Input autoComplete="off" {...register("first_name")} />
            </FormField>
            <FormField id="middle_name" label="Middle name (optional)" error={errors.middle_name}>
              <Input autoComplete="off" {...register("middle_name")} />
            </FormField>
            <FormField
              required
              id="date_of_birth"
              label="Date of birth"
              description={age === undefined ? undefined : `Age: ${age}`}
              error={errors.date_of_birth}
            >
              <Input type="date" {...register("date_of_birth")} />
            </FormField>
            <FormField required id="sex" label="Sex" error={errors.sex}>
              <Controller
                control={control}
                name="sex"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger ref={field.ref} id="sex" className="w-full">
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
              <Input type="tel" autoComplete="off" {...register("contact_number")} />
            </FormField>
          </div>
          <FormField id="address" label="Address (optional)" error={errors.address}>
            <Input autoComplete="off" {...register("address")} />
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
            <FormField id="father_name" label="Father's name (optional)" error={errors.father_name}>
              <Input {...register("father_name")} />
            </FormField>
            <FormField
              id="father_occupation"
              label="Father's occupation (optional)"
              error={errors.father_occupation}
            >
              <Input {...register("father_occupation")} />
            </FormField>
            <FormField id="mother_name" label="Mother's name (optional)" error={errors.mother_name}>
              <Input {...register("mother_name")} />
            </FormField>
            <FormField
              id="mother_occupation"
              label="Mother's occupation (optional)"
              error={errors.mother_occupation}
            >
              <Input {...register("mother_occupation")} />
            </FormField>
          </div>
        </FieldSet>

        <FormField id="remarks" label="Remarks (optional)" error={errors.remarks}>
          <Textarea rows={3} {...register("remarks")} />
        </FormField>

        <div>
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
