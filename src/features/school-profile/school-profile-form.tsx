import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { SchoolProfile } from "./api";
import { type SchoolProfileFormValues, schoolProfileFormSchema } from "./schema";

type SchoolProfileFormProps = {
  profile: SchoolProfile;
  onSubmit: (values: SchoolProfileFormValues) => Promise<unknown>;
};

export function SchoolProfileForm({ profile, onSubmit }: SchoolProfileFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SchoolProfileFormValues>({
    resolver: zodResolver(schoolProfileFormSchema),
    defaultValues: {
      name: profile.name,
      address: profile.address ?? "",
      phones: profile.phones ?? "",
      emails: profile.emails ?? "",
      prepared_by: profile.prepared_by ?? "",
      principal_name: profile.principal_name ?? "",
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField required id="name" label="School name" error={errors.name}>
          <Input {...register("name")} />
        </FormField>
        <FormField id="address" label="Address (optional)" error={errors.address}>
          <Input {...register("address")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="phones" label="Telephone numbers (optional)" error={errors.phones}>
            <Input {...register("phones")} />
          </FormField>
          <FormField id="emails" label="Email addresses (optional)" error={errors.emails}>
            <Input {...register("emails")} />
          </FormField>
        </div>
        <FormField
          id="prepared_by"
          label="Prepared by (optional)"
          description="Printed at the bottom of reports."
          error={errors.prepared_by}
        >
          <Input {...register("prepared_by")} />
        </FormField>
        <FormField
          id="principal_name"
          label="Principal (optional)"
          description="Signs the SF9 report cards."
          error={errors.principal_name}
        >
          <Input {...register("principal_name")} />
        </FormField>
        <div>
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
