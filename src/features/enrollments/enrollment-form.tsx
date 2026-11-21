import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { GradeSelect } from "@/components/grade-select";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Section } from "@/features/sections/api";
import { isSeniorHigh, strands } from "@/lib/grade-levels";
import {
  type EnrollmentFormValues,
  enrollmentFormSchema,
  enrollmentStatuses,
  studentTypes,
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
});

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
    formState: { errors, isSubmitting },
  } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(enrollmentFormSchema),
    defaultValues,
  });

  const grade = watch("grade");
  const status = watch("status");
  const homerooms = sections.filter((s) => s.program === "regular" && s.grade === grade);
  const snedSections = sections.filter((s) => s.program === "sned");

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="enrollment-grade" label="Grade" error={errors.grade}>
            <Controller
              control={control}
              name="grade"
              render={({ field }) => (
                <GradeSelect
                  id="enrollment-grade"
                  value={Number.isNaN(field.value) ? null : field.value}
                  invalid={!!errors.grade}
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
                  <SelectTrigger id="enrollment-section_id" className="w-full">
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
                    <SelectTrigger id="enrollment-strand" className="w-full">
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
                  <SelectTrigger id="enrollment-sned_section_id" className="w-full">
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
          <FormField id="enrollment-student_type" label="New / old" error={errors.student_type}>
            <Controller
              control={control}
              name="student_type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="enrollment-student_type" className="w-full">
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
          <FormField id="enrollment-status" label="Status" error={errors.status}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="enrollment-status" className="w-full">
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
          <FormField id="enrollment-enrolled_on" label="Enrollment date" error={errors.enrolled_on}>
            <Input type="date" {...register("enrolled_on")} />
          </FormField>
          {status === "cancelled" && (
            <FormField
              id="enrollment-cancelled_on"
              label="Cancelled on"
              error={errors.cancelled_on}
            >
              <Input type="date" {...register("cancelled_on")} />
            </FormField>
          )}
        </div>
        <FormField id="enrollment-remarks" label="Remarks (optional)" error={errors.remarks}>
          <Textarea rows={2} {...register("remarks")} />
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
