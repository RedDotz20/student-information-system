import type { EnrollmentWithRelations } from "@/features/enrollments/api";
import { lisStatuses, subsidyOrigins, subsidyStatuses } from "@/features/enrollments/schema";
import { activeStatuses } from "@/features/sections/class-list";

type Column = { header: string; value: (e: EnrollmentWithRelations) => string };

export type RosterReport = {
  title: string;
  description: string;
  includes: (e: EnrollmentWithRelations) => boolean;
  columns: Column[];
};

const label = (options: Record<string, string>, value: string | null) =>
  value === null ? "—" : (options[value] ?? value);
const yesNo = (value: boolean) => (value ? "Yes" : "No");

const subsidyColumns: Column[] = [
  { header: "Status", value: (e) => label(subsidyStatuses, e.subsidy_status) },
  { header: "Coming from", value: (e) => label(subsidyOrigins, e.subsidy_origin) },
  { header: "Application", value: (e) => yesNo(e.subsidy_application_submitted) },
  { header: "Encoded", value: (e) => yesNo(e.subsidy_encoded) },
];

const active = (e: EnrollmentWithRelations) => activeStatuses.includes(e.status);

/** Printable lists that replace the ESC GRANTEES, LIS ISSUE and confirmation sheets. */
export const rosterReports = {
  esc: {
    title: "ESC grantees",
    description: "Grades 7-10 learners with an ESC record, and where each application stands.",
    includes: (e) => active(e) && e.subsidy === "esc",
    columns: subsidyColumns,
  },
  "shs-voucher": {
    title: "SHS voucher (VMS) recipients",
    description: "Grades 11-12 learners with a voucher record.",
    includes: (e) => active(e) && e.subsidy === "shs_vp",
    columns: subsidyColumns,
  },
  lis: {
    title: "LIS issues",
    description: "Learners not yet enrolled in LIS or with an LIS problem to fix.",
    includes: (e) => active(e) && (e.lis_status === "issue" || e.lis_status === "not_enrolled"),
    columns: [
      { header: "LRN", value: (e) => e.student?.lrn ?? "—" },
      { header: "LIS status", value: (e) => label(lisStatuses, e.lis_status) },
      { header: "LIS remarks", value: (e) => e.lis_remarks ?? "" },
    ],
  },
  "for-confirmation": {
    title: "Learners for confirmation",
    description: "Learners whose enrollment is not yet confirmed.",
    includes: (e) => e.status === "for_confirmation",
    columns: [{ header: "Remarks", value: (e) => e.remarks ?? "" }],
  },
} satisfies Record<string, RosterReport>;

export type RosterReportId = keyof typeof rosterReports;

export const isRosterReportId = (id: string): id is RosterReportId => id in rosterReports;

/** The report's learners, by grade then surname. */
export function rosterRows(report: RosterReport, enrollments: readonly EnrollmentWithRelations[]) {
  return enrollments
    .filter(report.includes)
    .toSorted(
      (a, b) =>
        a.grade - b.grade ||
        (a.student?.last_name ?? "").localeCompare(b.student?.last_name ?? "") ||
        (a.student?.first_name ?? "").localeCompare(b.student?.first_name ?? ""),
    );
}
