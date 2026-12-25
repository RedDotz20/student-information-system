import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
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
import { coursesQueryOptions } from "@/features/courses/queries";
import { studentsQueryOptions } from "@/features/students/queries";
import { type EnrollmentFormValues, enrollmentFormSchema, enrollmentStatuses } from "./schema";

type EnrollmentFormProps = {
  defaultValues?: Partial<EnrollmentFormValues>;
  /** Lock student/course when editing an existing enrollment. */
  lockParticipants?: boolean;
  /** Teachers may only record grades: the term is locked and "dropped" isn't offered. */
  gradingOnly?: boolean;
  submitLabel: string;
  onSubmit: (values: EnrollmentFormValues) => Promise<unknown>;
};

export function EnrollmentForm({
  defaultValues,
  lockParticipants = false,
  gradingOnly = false,
  submitLabel,
  onSubmit,
}: EnrollmentFormProps) {
  const students = useQuery(studentsQueryOptions());
  const courses = useQuery(coursesQueryOptions());

  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(enrollmentFormSchema),
    defaultValues: {
      student_id: "",
      course_id: "",
      term: "",
      status: "enrolled",
      grade: null,
      ...defaultValues,
    },
  });

  const isCompleted = watch("status") === "completed";
  const gradeHint =
    watch("grade") == null
      ? "Set status to completed to record a grade."
      : "Only completed enrollments have a grade. Saving removes this one.";
  const statuses = gradingOnly
    ? enrollmentStatuses.filter((status) => status !== "dropped")
    : enrollmentStatuses;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField id="student_id" label="Student" error={errors.student_id}>
          <Controller
            control={control}
            name="student_id"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={lockParticipants}
              >
                <SelectTrigger
                  id="student_id"
                  aria-invalid={!!errors.student_id}
                  className="w-full"
                >
                  <SelectValue placeholder="Select a student" />
                </SelectTrigger>
                <SelectContent>
                  {students.data?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.student_number} — {s.last_name}, {s.first_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <FormField id="course_id" label="Course" error={errors.course_id}>
          <Controller
            control={control}
            name="course_id"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={lockParticipants}
              >
                <SelectTrigger id="course_id" aria-invalid={!!errors.course_id} className="w-full">
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.data?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <FormField id="term" label="Term" error={errors.term}>
          <Input placeholder="2025-2026 2nd Sem" readOnly={gradingOnly} {...register("term")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="status" label="Status" error={errors.status}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="status" className="w-full capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statuses.map((status) => (
                      <SelectItem key={status} value={status} className="capitalize">
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            id="grade"
            label="Grade (0–100)"
            description={isCompleted ? undefined : gradeHint}
            error={isCompleted ? errors.grade : undefined}
          >
            <Input
              type="number"
              step="0.01"
              min={0}
              max={100}
              disabled={!isCompleted}
              {...register("grade", {
                setValueAs: (v) => (v === "" || v === null ? null : Number(v)),
              })}
            />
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
