import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { appRoles } from "@/features/auth/permissions";
import { studentsQueryOptions } from "@/features/students/queries";
import { NONE, type UserAccessFormValues, userAccessFormSchema } from "./schema";

type UserAccessFormProps = {
  defaultValues: UserAccessFormValues;
  /** Students already linked to another account; each record can only have one. */
  unavailableStudentIds: ReadonlySet<string>;
  onSubmit: (values: UserAccessFormValues) => Promise<unknown>;
};

export function UserAccessForm({
  defaultValues,
  unavailableStudentIds,
  onSubmit,
}: UserAccessFormProps) {
  const students = useQuery(studentsQueryOptions());
  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UserAccessFormValues>({
    resolver: zodResolver(userAccessFormSchema),
    defaultValues,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField id="role" label="Role" error={errors.role}>
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="role" className="w-full capitalize">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No access</SelectItem>
                  {appRoles.map((role) => (
                    <SelectItem key={role} value={role} className="capitalize">
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        {watch("role") === "student" && (
          <FormField
            id="student_id"
            label="Student record"
            description="The record and grades this account can see. Confirm the person's identity first."
            error={errors.student_id}
          >
            <Controller
              control={control}
              name="student_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="student_id" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not linked</SelectItem>
                    {students.data
                      ?.filter((s) => !unavailableStudentIds.has(s.id))
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.student_number} — {s.last_name}, {s.first_name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
        )}
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
