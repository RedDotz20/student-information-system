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
import { programs, type SectionFormValues, sectionFormSchema } from "./schema";

export const emptySection: SectionFormValues = {
  name: "",
  program: "regular",
  grade: null,
  room: "",
  adviser_name: "",
  schedule: "",
};

type SectionFormProps = {
  defaultValues: SectionFormValues;
  submitLabel: string;
  onSubmit: (values: SectionFormValues) => Promise<unknown>;
};

export function SectionForm({ defaultValues, submitLabel, onSubmit }: SectionFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SectionFormValues>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues,
  });
  const isSned = watch("program") === "sned";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField id="name" label="Section name" error={errors.name}>
          <Input placeholder="St. Clare" {...register("name")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="program" label="Program" error={errors.program}>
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
                  <SelectTrigger id="program" className="w-full">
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
                  id="grade"
                  value={isSned ? null : field.value}
                  onChange={field.onChange}
                  invalid={!!errors.grade}
                  placeholder={isSned ? "Mixed grades" : undefined}
                />
              )}
            />
          </FormField>
          <FormField id="adviser_name" label="Adviser (optional)" error={errors.adviser_name}>
            <Input {...register("adviser_name")} />
          </FormField>
          <FormField id="room" label="Room (optional)" error={errors.room}>
            <Input {...register("room")} />
          </FormField>
        </div>
        <FormField id="schedule" label="Class time (optional)" error={errors.schedule}>
          <Input placeholder="7:10-3:30 PM" {...register("schedule")} />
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
