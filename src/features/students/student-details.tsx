import type { Student } from "./api";

/** Read-only counterpart of `StudentForm`. */
export function StudentDetails({ student }: { student: Student }) {
  const rows = [
    ["Student number", student.student_number],
    ["Email", student.email],
    ["Program", student.program],
    ["Year level", student.year_level],
    ["Date of birth", student.date_of_birth ?? "—"],
  ] as const;

  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
