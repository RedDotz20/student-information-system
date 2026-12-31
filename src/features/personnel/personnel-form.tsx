import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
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
import { UnsavedChanges } from "@/components/unsaved-changes";
import {
  employmentStatuses,
  type StaffMemberFormValues,
  staffCategories,
  staffMemberFormSchema,
} from "./schema";

export const emptyStaffMember: StaffMemberFormValues = {
  last_name: "",
  first_name: "",
  middle_name: "",
  category: "teaching",
  employment_status: "active",
  designation: "",
  teaching_load: "",
  degree: "",
  prc_license_no: "",
  is_licensed: false,
  average_working_days: "",
  email: "",
  mobile: "",
  address: "",
  date_of_birth: "",
  date_hired: "",
  remarks: "",
};

type PersonnelFormProps = {
  defaultValues: StaffMemberFormValues;
  submitLabel: string;
  onSubmit: (values: StaffMemberFormValues) => Promise<unknown>;
};

export function PersonnelForm({ defaultValues, submitLabel, onSubmit }: PersonnelFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<StaffMemberFormValues>({
    resolver: zodResolver(staffMemberFormSchema),
    defaultValues,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <UnsavedChanges dirty={isDirty && !isSubmitting} />
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField required id="staff-last_name" label="Surname" error={errors.last_name}>
            <Input autoComplete="off" {...register("last_name")} />
          </FormField>
          <FormField required id="staff-first_name" label="First name" error={errors.first_name}>
            <Input autoComplete="off" {...register("first_name")} />
          </FormField>
          <FormField
            id="staff-middle_name"
            label="Middle name (optional)"
            error={errors.middle_name}
          >
            <Input autoComplete="off" {...register("middle_name")} />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField required id="staff-category" label="Group" error={errors.category}>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} id="staff-category" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(staffCategories).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            required
            id="staff-employment_status"
            label="Status"
            error={errors.employment_status}
          >
            <Controller
              control={control}
              name="employment_status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} id="staff-employment_status" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(employmentStatuses).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            id="staff-designation"
            label="Designation / subjects taught (optional)"
            error={errors.designation}
          >
            <Input placeholder="Grade 3 Adviser, Math" {...register("designation")} />
          </FormField>
          <FormField
            id="staff-teaching_load"
            label="Teaching load (optional)"
            error={errors.teaching_load}
          >
            <Input {...register("teaching_load")} />
          </FormField>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Credentials</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="staff-degree" label="Degree / major (optional)" error={errors.degree}>
              <Input placeholder="BSEd - English" {...register("degree")} />
            </FormField>
            <FormField
              id="staff-prc_license_no"
              label="PRC license no. (optional)"
              error={errors.prc_license_no}
            >
              <Input {...register("prc_license_no")} />
            </FormField>
            <Field orientation="horizontal">
              <input
                id="staff-is_licensed"
                type="checkbox"
                className="size-4 accent-primary"
                {...register("is_licensed")}
              />
              <FieldLabel htmlFor="staff-is_licensed">
                Licensed professional teacher (LPT)
              </FieldLabel>
            </Field>
            <FormField
              id="staff-average_working_days"
              label="Average working days (optional)"
              error={errors.average_working_days}
            >
              <Input {...register("average_working_days")} />
            </FormField>
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Contact and dates</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="staff-email" label="Email (optional)" error={errors.email}>
              <Input type="email" autoComplete="off" {...register("email")} />
            </FormField>
            <FormField id="staff-mobile" label="Mobile no. (optional)" error={errors.mobile}>
              <Input type="tel" autoComplete="off" {...register("mobile")} />
            </FormField>
            <FormField
              id="staff-date_of_birth"
              label="Date of birth (optional)"
              error={errors.date_of_birth}
            >
              <Input type="date" {...register("date_of_birth")} />
            </FormField>
            <FormField
              id="staff-date_hired"
              label="Date hired (optional)"
              error={errors.date_hired}
            >
              <Input type="date" {...register("date_hired")} />
            </FormField>
          </div>
          <FormField id="staff-address" label="Address (optional)" error={errors.address}>
            <Input autoComplete="off" {...register("address")} />
          </FormField>
        </FieldSet>

        <FormField id="staff-remarks" label="Remarks (optional)" error={errors.remarks}>
          <Textarea rows={2} {...register("remarks")} />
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
