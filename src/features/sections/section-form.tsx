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
import { UnsavedChanges } from "@/components/unsaved-changes";
import { programs, type SectionFormValues, sectionFormSchema } from "./schema";

export const emptySection: SectionFormValues = {
  name: "",
  program: "regular",
  grade: null,
  room: "",
  adviser_id: "",
  adviser_name: "",
  schedule: "",
};

/** Radix Select cannot hold an empty value, so "none" stands in for "not in the directory". */
const NONE = "none";

export type AdviserOption = { id: string; name: string };

type SectionFormProps = {
  defaultValues: SectionFormValues;
  /** Active personnel the registrar can pick as adviser. */
  advisers: readonly AdviserOption[];
  submitLabel: string;
  onSubmit: (values: SectionFormValues) => Promise<unknown>;
};

export function SectionForm({ defaultValues, advisers, submitLabel, onSubmit }: SectionFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SectionFormValues>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues,
  });
  const isSned = watch("program") === "sned";
  const adviserId = watch("adviser_id");

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <UnsavedChanges dirty={isDirty && !isSubmitting} />
      <FieldGroup>
        <FormField required id="name" label="Section name" error={errors.name}>
          <Input placeholder="St. Clare" {...register("name")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField required id="program" label="Program" error={errors.program}>
            <Controller
              control={control}
              name="program"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    if (v === "sned") setValue("grade", null);
                  }}
                >
                  <SelectTrigger ref={field.ref} id="program" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(programs).map(([value, label]) => (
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
            required={!isSned}
            id="grade"
            label="Grade"
            description={
              isSned ? "SNED sections can hold learners from several grades." : undefined
            }
            error={errors.grade}
          >
            <Controller
              control={control}
              name="grade"
              render={({ field }) => (
                <GradeSelect
                  ref={field.ref}
                  id="grade"
                  value={isSned ? null : field.value}
                  onChange={field.onChange}
                  placeholder={isSned ? "Mixed grades" : undefined}
                />
              )}
            />
          </FormField>
          <FormField id="adviser_id" label="Adviser (optional)" error={errors.adviser_id}>
            <Controller
              control={control}
              name="adviser_id"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(v) => {
                    const picked = advisers.find((a) => a.id === v);
                    field.onChange(picked ? picked.id : "");
                    if (picked) setValue("adviser_name", picked.name);
                  }}
                >
                  <SelectTrigger ref={field.ref} id="adviser_id" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not in personnel list</SelectItem>
                    {advisers.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          {!adviserId && (
            <FormField
              id="adviser_name"
              label="Adviser name (optional)"
              error={errors.adviser_name}
            >
              <Input {...register("adviser_name")} />
            </FormField>
          )}
          <FormField id="room" label="Room (optional)" error={errors.room}>
            <Input {...register("room")} />
          </FormField>
        </div>
        <FormField id="schedule" label="Class time (optional)" error={errors.schedule}>
          <Input placeholder="7:10-3:30 PM" {...register("schedule")} />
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
