import { zodResolver } from "@hookform/resolvers/zod";
import type { Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { GradeSelect } from "@/components/grade-select";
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
import type { Section } from "@/features/sections/api";
import { isSeniorHigh, strands } from "@/lib/grade-levels";
import {
  type EnrollmentFormValues,
  enrollmentFormSchema,
  enrollmentStatuses,
  lisStatuses,
  studentTypes,
  subsidies,
  subsidyFitsGrade,
  subsidyOrigins,
  subsidyStatuses,
} from "./schema";

/** Radix Select cannot hold an empty value, so "none" stands in for a blank choice. */
const NONE = "none";

const today = () => new Date().toLocaleDateString("en-CA");

export const emptyEnrollment = (): EnrollmentFormValues => ({
  grade: Number.NaN,
  section_id: "",
  sned_section_id: "",
  strand: "",
  registration_number: "",
  student_type: "new",
  status: "enrolled",
  enrolled_on: today(),
  cancelled_on: "",
  remarks: "",
  subsidy: "",
  subsidy_status: "",
  subsidy_origin: "",
  subsidy_application_submitted: false,
  subsidy_encoded: false,
  lis_status: "",
  lis_remarks: "",
});

type OptionalSelectProps = {
  ref?: Ref<HTMLButtonElement>;
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: Record<string, string>;
  noneLabel: string;
};

function OptionalSelect({ ref, id, value, onChange, options, noneLabel }: OptionalSelectProps) {
  return (
    <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)}>
      <SelectTrigger ref={ref} id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{noneLabel}</SelectItem>
        {Object.entries(options).map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type EnrollmentFormProps = {
  defaultValues: EnrollmentFormValues;
  /** Sections of the enrollment's school year. */
  sections: readonly Pick<Section, "id" | "name" | "grade" | "program">[];
  submitLabel: string;
  onSubmit: (values: EnrollmentFormValues) => Promise<unknown>;
};

export function EnrollmentForm({
  defaultValues,
  sections,
  submitLabel,
  onSubmit,
}: EnrollmentFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(enrollmentFormSchema),
    defaultValues,
  });

  const grade = watch("grade");
  const status = watch("status");
  const homerooms = sections.filter((s) => s.program === "regular" && s.grade === grade);
  const snedSections = sections.filter((s) => s.program === "sned");
  const subsidy = watch("subsidy");
  const subsidyOptions: Record<string, string> = Object.fromEntries(
    Object.entries(subsidies).filter(
      ([key]) => key === subsidy || subsidyFitsGrade(key as keyof typeof subsidies, grade),
    ),
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <UnsavedChanges dirty={isDirty && !isSubmitting} />
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField required id="enrollment-grade" label="Grade" error={errors.grade}>
            <Controller
              control={control}
              name="grade"
              render={({ field }) => (
                <GradeSelect
                  ref={field.ref}
                  id="enrollment-grade"
                  value={Number.isNaN(field.value) ? null : field.value}
                  onChange={(g) => {
                    field.onChange(g);
                    // The homeroom and strand depend on the grade.
                    setValue("section_id", "");
                    if (!isSeniorHigh(g)) setValue("strand", "");
                  }}
                />
              )}
            />
          </FormField>
          <FormField
            id="enrollment-section_id"
            label="Section"
            description={
              !Number.isNaN(grade) && homerooms.length === 0
                ? "No section for this grade yet. Add one under Sections."
                : undefined
            }
            error={errors.section_id}
          >
            <Controller
              control={control}
              name="section_id"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                >
                  <SelectTrigger ref={field.ref} id="enrollment-section_id" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not assigned</SelectItem>
                    {homerooms.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          {isSeniorHigh(grade) && (
            <FormField id="enrollment-strand" label="Strand" error={errors.strand}>
              <Controller
                control={control}
                name="strand"
                render={({ field }) => (
                  <Select
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <SelectTrigger ref={field.ref} id="enrollment-strand" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Not set</SelectItem>
                      {Object.entries(strands).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          )}
          <FormField
            id="enrollment-sned_section_id"
            label="SNED section"
            description="Only for learners in the SNED program."
            error={errors.sned_section_id}
          >
            <Controller
              control={control}
              name="sned_section_id"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                >
                  <SelectTrigger ref={field.ref} id="enrollment-sned_section_id" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not in SNED</SelectItem>
                    {snedSections.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            id="enrollment-registration_number"
            label="Registration no. (optional)"
            error={errors.registration_number}
          >
            <Input placeholder="036-2026" {...register("registration_number")} />
          </FormField>
          <FormField
            required
            id="enrollment-student_type"
            label="New / old"
            error={errors.student_type}
          >
            <Controller
              control={control}
              name="student_type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} id="enrollment-student_type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(studentTypes).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField required id="enrollment-status" label="Status" error={errors.status}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} id="enrollment-status" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(enrollmentStatuses).map(([value, label]) => (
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
            id="enrollment-enrolled_on"
            label="Enrollment date"
            error={errors.enrolled_on}
          >
            <Input type="date" {...register("enrolled_on")} />
          </FormField>
          {status === "cancelled" && (
            <FormField
              required
              id="enrollment-cancelled_on"
              label="Cancelled on"
              error={errors.cancelled_on}
            >
              <Input type="date" {...register("cancelled_on")} />
            </FormField>
          )}
        </div>
        {Object.keys(subsidyOptions).length > 0 && (
          <FieldSet>
            <FieldLegend variant="label">Subsidy</FieldLegend>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="enrollment-subsidy" label="Program" error={errors.subsidy}>
                <Controller
                  control={control}
                  name="subsidy"
                  render={({ field }) => (
                    <OptionalSelect
                      ref={field.ref}
                      id="enrollment-subsidy"
                      value={field.value}
                      onChange={(v) => {
                        field.onChange(v);
                        if (v === "") setValue("subsidy_status", "");
                        else if (!watch("subsidy_status")) setValue("subsidy_status", "grantee");
                      }}
                      options={subsidyOptions}
                      noneLabel="None"
                    />
                  )}
                />
              </FormField>
              {subsidy && (
                <>
                  <FormField
                    id="enrollment-subsidy_status"
                    label="Subsidy status"
                    error={errors.subsidy_status}
                  >
                    <Controller
                      control={control}
                      name="subsidy_status"
                      render={({ field }) => (
                        <OptionalSelect
                          ref={field.ref}
                          id="enrollment-subsidy_status"
                          value={field.value}
                          onChange={field.onChange}
                          options={subsidyStatuses}
                          noneLabel="Not set"
                        />
                      )}
                    />
                  </FormField>
                  <FormField
                    id="enrollment-subsidy_origin"
                    label="Coming from"
                    error={errors.subsidy_origin}
                  >
                    <Controller
                      control={control}
                      name="subsidy_origin"
                      render={({ field }) => (
                        <OptionalSelect
                          ref={field.ref}
                          id="enrollment-subsidy_origin"
                          value={field.value}
                          onChange={field.onChange}
                          options={subsidyOrigins}
                          noneLabel="Not noted"
                        />
                      )}
                    />
                  </FormField>
                  <div className="grid content-end gap-2">
                    <Field orientation="horizontal">
                      <input
                        id="enrollment-subsidy_application_submitted"
                        type="checkbox"
                        className="size-4 accent-primary"
                        {...register("subsidy_application_submitted")}
                      />
                      <FieldLabel htmlFor="enrollment-subsidy_application_submitted">
                        Application submitted
                      </FieldLabel>
                    </Field>
                    <Field orientation="horizontal">
                      <input
                        id="enrollment-subsidy_encoded"
                        type="checkbox"
                        className="size-4 accent-primary"
                        {...register("subsidy_encoded")}
                      />
                      <FieldLabel htmlFor="enrollment-subsidy_encoded">
                        Encoded in portal
                      </FieldLabel>
                    </Field>
                  </div>
                </>
              )}
            </div>
          </FieldSet>
        )}
        <FieldSet>
          <FieldLegend variant="label">LIS</FieldLegend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="enrollment-lis_status" label="LIS status" error={errors.lis_status}>
              <Controller
                control={control}
                name="lis_status"
                render={({ field }) => (
                  <OptionalSelect
                    ref={field.ref}
                    id="enrollment-lis_status"
                    value={field.value}
                    onChange={field.onChange}
                    options={lisStatuses}
                    noneLabel="Not checked"
                  />
                )}
              />
            </FormField>
            <FormField
              id="enrollment-lis_remarks"
              label="LIS remarks (optional)"
              error={errors.lis_remarks}
            >
              <Input placeholder="No SF10 submitted" {...register("lis_remarks")} />
            </FormField>
          </div>
        </FieldSet>
        <FormField id="enrollment-remarks" label="Remarks (optional)" error={errors.remarks}>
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
