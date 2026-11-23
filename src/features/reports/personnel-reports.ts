import type { StaffMember } from "@/features/personnel/api";
import { type StaffCategory, staffCategories } from "@/features/personnel/schema";

type Column = { header: string; value: (m: StaffMember) => string; wide?: boolean };

export type PersonnelReport = { title: string; description: string; columns: Column[] };

const orDash = (value: string | null) => value ?? "—";

/** Printable lists that replace the SHS recognition profile and MEMO SIGNATURE sheets. */
export const personnelReports = {
  "personnel-profile": {
    title: "Personnel profile",
    description: "Degree, PRC license, teaching load and working days of active personnel.",
    columns: [
      { header: "Degree / major", value: (m) => orDash(m.degree) },
      { header: "PRC", value: (m) => orDash(m.prc_license_no) },
      {
        header: "Teaching load / designation",
        value: (m) => orDash(m.teaching_load ?? m.designation),
      },
      { header: "Working days / week", value: (m) => orDash(m.average_working_days) },
    ],
  },
  "memo-signature": {
    title: "Memo signature sheet",
    description: "Active personnel with a blank column for signing memos.",
    columns: [
      { header: "Signature", value: () => "", wide: true },
      { header: "Designation", value: (m) => orDash(m.designation) },
      { header: "Licensed", value: (m) => (m.is_licensed ? "LPT" : "") },
    ],
  },
} satisfies Record<string, PersonnelReport>;

export type PersonnelReportId = keyof typeof personnelReports;

export const isPersonnelReportId = (id: string): id is PersonnelReportId =>
  Object.hasOwn(personnelReports, id);

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Active personnel grouped in workbook order, each group sorted by surname then first name. */
export function personnelGroups(members: readonly StaffMember[]) {
  const active = members
    .filter((m) => m.employment_status === "active")
    .sort(
      (a, b) =>
        collator.compare(a.last_name, b.last_name) || collator.compare(a.first_name, b.first_name),
    );
  return (Object.entries(staffCategories) as [StaffCategory, string][])
    .map(([category, label]) => ({
      category,
      label,
      members: active.filter((m) => m.category === category),
    }))
    .filter((g) => g.members.length > 0);
}
