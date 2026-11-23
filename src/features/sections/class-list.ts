/** Statuses that count as "in the class" for lists and totals. */
export const activeStatuses: readonly string[] = ["enrolled", "for_confirmation"];

type Learner = {
  last_name: string;
  first_name: string;
  middle_name: string | null;
  sex: string | null;
};

/** "SURNAME, First, Middle" — the naming the registrar's lists use. */
export function listName(s: Pick<Learner, "last_name" | "first_name" | "middle_name">) {
  return [s.last_name.toUpperCase(), s.first_name, s.middle_name].filter(Boolean).join(", ");
}

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Split a class into MALE / FEMALE / unspecified, each sorted by surname then first name. */
export function splitBySex<T extends { student: Learner | null }>(rows: readonly T[]) {
  const sorted = rows
    .filter((r): r is T & { student: Learner } => r.student !== null)
    .toSorted(
      (a, b) =>
        collator.compare(a.student.last_name, b.student.last_name) ||
        collator.compare(a.student.first_name, b.student.first_name),
    );
  return {
    male: sorted.filter((r) => r.student.sex === "male"),
    female: sorted.filter((r) => r.student.sex === "female"),
    unspecified: sorted.filter((r) => r.student.sex !== "male" && r.student.sex !== "female"),
  };
}

/** Male / female / total among active enrollments. */
export function countBySex(
  rows: readonly { status: string; student: { sex: string | null } | null }[],
) {
  const active = rows.filter((r) => activeStatuses.includes(r.status));
  const male = active.filter((r) => r.student?.sex === "male").length;
  const female = active.filter((r) => r.student?.sex === "female").length;
  return { male, female, total: active.length };
}
