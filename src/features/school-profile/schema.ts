import { z } from "zod";

export const schoolProfileFormSchema = z.object({
  name: z.string().trim().min(1, "School name is required").max(200),
  address: z.string().trim().max(300),
  phones: z.string().trim().max(200),
  emails: z.string().trim().max(200),
  prepared_by: z.string().trim().max(120),
  principal_name: z.string().trim().max(120),
});

export type SchoolProfileFormValues = z.infer<typeof schoolProfileFormSchema>;
