import { zodResolver } from "@hookform/resolvers/zod";
import { type Control, Controller, useForm } from "react-hook-form";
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
import { strands } from "@/lib/grade-levels";
import { type SubjectFormValues, subjectFormSchema } from "./schema";

/** Radix Select cannot hold an empty value, so "none" stands in for it. */
const NONE = "none";

export const emptySubject: SubjectFormValues = {
  name: "",
  parent_id: "",
  strand: "",
  semester: "1",
  sort_order: "0",
};

type SubjectFormProps = {
  /** Prefix for field ids, so two forms can share a page. */
  idPrefix: string;
  defaultValues: SubjectFormValues;
  seniorHigh: boolean;
  /** Top-level subjects this one can be a component of (e.g. MAPEH). */
  parents: readonly { id: string; name: string }[];
  submitLabel: string;
  onSubmit: (values: SubjectFormValues) => Promise<unknown>;
};

function OptionalSelect({
  id,
  control,
  name,
  emptyLabel,
  options,
}: {
  id: string;
  control: Control<SubjectFormValues>;
  name: "parent_id" | "strand" | "semester";
  emptyLabel?: string;
  options: readonly [string, string][];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          value={field.value || NONE}
          onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
        >
          <SelectTrigger ref={field.ref} id={id} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {emptyLabel && <SelectItem value={NONE}>{emptyLabel}</SelectItem>}
            {options.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  );
}

export function SubjectForm({
  idPrefix,
  defaultValues,
  seniorHigh,
  parents,
  submitLabel,
  onSubmit,
}: SubjectFormProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubjectFormValues>({ resolver: zodResolver(subjectFormSchema), defaultValues });
  const id = (field: string) => `${idPrefix}-${field}`;

  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        const saved = await onSubmit(values);
        if (saved) reset(defaultValues);
      })}
      noValidate
    >
      <FieldGroup>
        <FormField required id={id("name")} label="Subject" error={errors.name}>
          <Input placeholder="Mathematics" {...register("name")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={id("parent")} label="Component of" error={errors.parent_id}>
            <OptionalSelect
              id={id("parent")}
              control={control}
              name="parent_id"
              emptyLabel="None (a learning area)"
              options={parents.map((p) => [p.id, p.name])}
            />
          </FormField>
          <FormField
            required
            id={id("order")}
            label="Order on the report card"
            error={errors.sort_order}
          >
            <Input inputMode="numeric" {...register("sort_order")} />
          </FormField>
        </div>
        {seniorHigh && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField required id={id("semester")} label="Semester" error={errors.semester}>
              <OptionalSelect
                id={id("semester")}
                control={control}
                name="semester"
                options={[
                  ["1", "First semester"],
                  ["2", "Second semester"],
                ]}
              />
            </FormField>
            <FormField id={id("strand")} label="Strand" error={errors.strand}>
              <OptionalSelect
                id={id("strand")}
                control={control}
                name="strand"
                emptyLabel="All strands (core)"
                options={Object.entries(strands)}
              />
            </FormField>
          </div>
        )}
        <div>
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
