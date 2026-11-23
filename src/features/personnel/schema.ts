import { z } from "zod";

/** Keep in sync with the staff_members.category check. Order follows the workbook. */
export const staffCategories = {
  administrative: "Administrators",
  teaching: "Teachers",
  part_time: "Part-time teachers",
  office: "Office personnel",
  maintenance: "Maintenance and guards",
} as const;
export type StaffCategory = keyof typeof staffCategories;

export const employmentStatuses = { active: "Active", resigned: "Resigned" } as const;
export type EmploymentStatus = keyof typeof employmentStatuses;

const keys = <T extends object>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const text = (max = 200) => z.string().trim().max(max, `Keep it under ${max} characters`);
const optionalDate = z.union([z.iso.date({ error: "Enter a valid date" }), z.literal("")]);

export const staffMemberFormSchema = z.object({
  last_name: text(100).min(1, "Enter the surname"),
  first_name: text(100).min(1, "Enter the first name"),
  middle_name: text(100),
  category: z.enum(keys(staffCategories)),
  employment_status: z.enum(keys(employmentStatuses)),
  designation: text(),
  teaching_load: text(),
  degree: text(),
  prc_license_no: text(20),
  is_licensed: z.boolean(),
  average_working_days: text(20),
  email: z.union([z.email("Enter a valid email address"), z.literal("")]),
  mobile: z.union([
    z
      .string()
      .trim()
      .regex(/^[0-9+()\-\s]{7,20}$/, "Use digits, spaces, + ( ) or -"),
    z.literal(""),
  ]),
  address: text(300),
  date_of_birth: optionalDate,
  date_hired: optionalDate,
  remarks: text(1000),
});

export type StaffMemberFormValues = z.infer<typeof staffMemberFormSchema>;

/** Active personnel as section adviser choices, e.g. "Ana M. Reyes", plus the current adviser. */
export const adviserOptions = (
  members: readonly {
    id: string;
    first_name: string;
    middle_name: string | null;
    last_name: string;
    employment_status: string;
  }[],
  currentId: string | null = null,
) =>
  members
    .filter((m) => m.employment_status === "active" || m.id === currentId)
    .map((m) => ({ id: m.id, name: fullName(m) }));

export const fullName = (m: {
  first_name: string;
  middle_name: string | null;
  last_name: string;
}) =>
  [m.first_name, m.middle_name ? `${m.middle_name.charAt(0)}.` : null, m.last_name]
    .filter(Boolean)
    .join(" ");
