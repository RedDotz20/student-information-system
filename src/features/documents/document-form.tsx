import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { GradeSelect } from "@/components/grade-select";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type DocumentFormValues,
  documentCopies,
  documentFormSchema,
  documentStatuses,
  documentTypes,
  fileProblem,
} from "./schema";

export const emptyDocument: DocumentFormValues = {
  type: "psa_birth_certificate",
  status: "submitted",
  copy: null,
  for_grade: null,
  received_on: "",
  notes: "",
};

const NONE = "none";

type DocumentFormProps = {
  defaultValues: DocumentFormValues;
  hasFile: boolean;
  submitLabel: string;
  onSubmit: (values: DocumentFormValues, file?: File) => Promise<unknown>;
};

export function DocumentForm({ defaultValues, hasFile, submitLabel, onSubmit }: DocumentFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DocumentFormValues>({ resolver: zodResolver(documentFormSchema), defaultValues });
  const [file, setFile] = useState<File | undefined>();
  const [fileError, setFileError] = useState<string | null>(null);
  const missing = watch("status") === "missing";

  return (
    <form
      onSubmit={handleSubmit((values) => (fileError ? undefined : onSubmit(values, file)))}
      noValidate
    >
      <FieldGroup>
        <FormField required id="document-type" label="Document" error={errors.type}>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger ref={field.ref} id="document-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(documentTypes).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField required id="document-status" label="Status" error={errors.status}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    if (v === "missing") setValue("received_on", "");
                  }}
                >
                  <SelectTrigger ref={field.ref} id="document-status" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(documentStatuses).map(([value, label]) => (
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
            id="document-copy"
            label={missing ? "Copy needed" : "Copy"}
            error={errors.copy}
          >
            <Controller
              control={control}
              name="copy"
              render={({ field }) => (
                <Select
                  value={field.value ?? NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? null : v)}
                >
                  <SelectTrigger ref={field.ref} id="document-copy" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not noted</SelectItem>
                    {Object.entries(documentCopies).map(([value, label]) => (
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
            id="document-for-grade"
            label="For grade"
            description="E.g. the SF10 from Grade 6"
            error={errors.for_grade}
          >
            <Controller
              control={control}
              name="for_grade"
              render={({ field }) => (
                <GradeSelect
                  ref={field.ref}
                  id="document-for-grade"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Any"
                />
              )}
            />
          </FormField>
          {!missing && (
            <FormField
              id="document-received-on"
              label="Received on (optional)"
              error={errors.received_on}
            >
              <Input type="date" {...register("received_on")} />
            </FormField>
          )}
        </div>
        <FormField id="document-notes" label="Notes (optional)" error={errors.notes}>
          <Input placeholder="3rd quarter only, needs a clear copy…" {...register("notes")} />
        </FormField>
        {!missing && (
          <Field data-invalid={fileError ? true : undefined}>
            <FieldLabel htmlFor="document-file">
              {hasFile ? "Replace scanned file" : "Scanned file"}
            </FieldLabel>
            <Input
              id="document-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              aria-describedby={
                fileError ? "document-file-help document-file-error" : "document-file-help"
              }
              aria-invalid={fileError ? true : undefined}
              onChange={(e) => {
                const next = e.target.files?.[0];
                setFile(next);
                setFileError(next ? fileProblem(next) : null);
              }}
            />
            <FieldDescription id="document-file-help">
              Optional. PDF or image, up to 10 MB.
            </FieldDescription>
            {fileError && <FieldError id="document-file-error">{fileError}</FieldError>}
          </Field>
        )}
        <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting ? "Saving…" : submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
}
